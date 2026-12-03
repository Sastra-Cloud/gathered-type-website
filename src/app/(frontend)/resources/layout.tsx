import { AudioPlayerProvider } from '@/components/books/audio-player-provider'

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  return <AudioPlayerProvider>{children}</AudioPlayerProvider>
}
