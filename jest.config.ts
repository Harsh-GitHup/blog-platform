import type { Config } from 'jest'
import nextJest from 'next/jest.js'

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: './',
})

const config: Config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  testPathIgnorePatterns: ['<rootDir>/tests/e2e/'],
}

const getJestConfig = createJestConfig(config)

export default async () => {
  const resolved = await getJestConfig()
  resolved.transformIgnorePatterns = [
    '/node_modules/(?!(htmlparser2|domelementtype|domhandler|domutils|dom-serializer|entities|nanoid)/)',
    '^.+\\.module\\.(css|sass|scss)$',
  ]
  return resolved
}
