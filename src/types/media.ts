export type AudioLanguage = {
  id: number
  language: string
  name: string
  label: string
  isDefault: boolean
}

export type PlayerStatus = 'loading' | 'ready' | 'error'
