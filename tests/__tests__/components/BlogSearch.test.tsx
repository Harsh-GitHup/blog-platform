import { render, screen, fireEvent, act } from '@testing-library/react';
import BlogSearch from '../../../components/BlogSearch';
import { useRouter, useSearchParams } from 'next/navigation';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

describe('BlogSearch Component', () => {
  const pushMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({ push: pushMock });
    (useSearchParams as jest.Mock).mockReturnValue({
      get: jest.fn((key) => null),
      toString: jest.fn(() => ''),
    });
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const categories = [
    { id: 'cat1', name: 'Technology' },
    { id: 'cat2', name: 'Lifestyle' }
  ];

  it('renders search input and category buttons', () => {
    render(<BlogSearch categories={categories} />);
    
    expect(screen.getByPlaceholderText('Search articles')).toBeInTheDocument();
    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.getByText('Technology')).toBeInTheDocument();
    expect(screen.getByText('Lifestyle')).toBeInTheDocument();
  });

  it('updates query and pushes to router after debounce', async () => {
    render(<BlogSearch categories={categories} />);
    
    const input = screen.getByPlaceholderText('Search articles');
    fireEvent.change(input, { target: { value: 'nextjs' } });
    
    expect(input).toHaveValue('nextjs');
    expect(pushMock).not.toHaveBeenCalled(); // due to debounce

    act(() => {
      jest.advanceTimersByTime(500);
    });

    expect(pushMock).toHaveBeenCalledWith('/blog?q=nextjs');
  });

  it('handles category change and pushes to router immediately', () => {
    render(<BlogSearch categories={categories} />);
    
    const techButton = screen.getByText('Technology');
    fireEvent.click(techButton);

    expect(pushMock).toHaveBeenCalledWith('/blog?category=Technology');
  });

  it('handles "All" category correctly by clearing category param', () => {
    (useSearchParams as jest.Mock).mockReturnValue({
      get: jest.fn((key) => key === 'category' ? 'Technology' : null),
      toString: jest.fn(() => 'category=Technology'),
    });

    render(<BlogSearch categories={categories} />);
    
    const allButton = screen.getByText('All');
    fireEvent.click(allButton);

    expect(pushMock).toHaveBeenCalledWith('/blog?');
  });

  it('aborts in-flight fetch for "re" when "react" query starts and ignores AbortError', async () => {
    const onResults = jest.fn();
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const fetchCalls: Array<{ url: string; signal: AbortSignal; resolve: (v: Response) => void; reject: (e: unknown) => void }> = [];

    const originalFetch = global.fetch;
    global.fetch = jest.fn((url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((resolve, reject) => {
        const signal = init?.signal as AbortSignal;
        const entry = { url: String(url), signal, resolve, reject };
        signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
        fetchCalls.push(entry);
      });
    }) as typeof fetch;

    try {
      render(<BlogSearch categories={categories} onResults={onResults} />);
      const input = screen.getByPlaceholderText('Search articles');

      fireEvent.change(input, { target: { value: 're' } });
      act(() => {
        jest.advanceTimersByTime(500);
      });

      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0].url).toBe('/api/posts?q=re');
      expect(fetchCalls[0].signal.aborted).toBe(false);

      fireEvent.change(input, { target: { value: 'react' } });
      act(() => {
        jest.advanceTimersByTime(500);
      });

      // Previous "re" request must be cancelled via AbortController cleanup
      expect(fetchCalls[0].signal.aborted).toBe(true);
      expect(fetchCalls).toHaveLength(2);
      expect(fetchCalls[1].url).toBe('/api/posts?q=react');

      await act(async () => {
        fetchCalls[1].resolve({
          ok: true,
          json: async () => ({ posts: [{ id: 'p-react', title: 'React Guide' }] }),
        } as unknown as Response);
        await Promise.resolve();
      });

      expect(onResults).toHaveBeenCalledTimes(1);
      expect(onResults).toHaveBeenCalledWith([{ id: 'p-react', title: 'React Guide' }]);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
      consoleErrorSpy.mockRestore();
    }
  });
});
