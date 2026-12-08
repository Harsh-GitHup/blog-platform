import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LikeButton from '../../../../components/blog/LikeButton';
import { pusherClient } from '../../../../lib/pusher';
import { likePost } from '../../../../app/actions/post-interactions';

jest.mock('../../../../lib/pusher', () => ({
  pusherClient: {
    subscribe: jest.fn(() => ({
      bind: jest.fn(),
      unbind: jest.fn(),
    })),
    unsubscribe: jest.fn(),
  },
}));

jest.mock('../../../../app/actions/post-interactions', () => ({
  likePost: jest.fn(),
}));

describe('LikeButton Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly with initial props', () => {
    render(<LikeButton postId="123" initialLikes={5} initialIsLiked={false} />);

    expect(screen.getByText('Like')).toBeInTheDocument();
    expect(screen.getByText('5 likes')).toBeInTheDocument();
  });

  it('renders correctly when already liked', () => {
    render(<LikeButton postId="123" initialLikes={1} initialIsLiked={true} />);

    expect(screen.getByText('Liked')).toBeInTheDocument();
    expect(screen.getByText('1 like')).toBeInTheDocument();
  });

  it('handles optimistic like update without sending client sessionId', async () => {
    (likePost as jest.Mock).mockResolvedValue({ success: true, action: 'like', likesCount: 6 });

    render(<LikeButton postId="123" initialLikes={5} initialIsLiked={false} />);

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByText('Liked')).toBeInTheDocument();
    expect(screen.getByText('6 likes')).toBeInTheDocument();

    await waitFor(() => {
      expect(likePost).toHaveBeenCalledWith('123');
    });
  });

  it('reverts optimistic update on failure', async () => {
    (likePost as jest.Mock).mockResolvedValue({ success: false, error: 'Failed' });

    render(<LikeButton postId="123" initialLikes={5} initialIsLiked={false} />);

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByText('Liked')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Like')).toBeInTheDocument();
      expect(screen.getByText('5 likes')).toBeInTheDocument();
    });
  });

  it('subscribes to Pusher channel on mount and updates counts without sessionId filtering', () => {
    const bindMock = jest.fn();
    (pusherClient!.subscribe as jest.Mock).mockReturnValue({
      bind: bindMock,
      unbind: jest.fn(),
    });

    const { unmount } = render(<LikeButton postId="123" initialLikes={5} initialIsLiked={false} />);

    expect(pusherClient!.subscribe).toHaveBeenCalledWith('post-123');
    expect(bindMock).toHaveBeenCalledWith('like-update', expect.any(Function));

    unmount();
    expect(pusherClient!.unsubscribe).toHaveBeenCalledWith('post-123');
  });
});
