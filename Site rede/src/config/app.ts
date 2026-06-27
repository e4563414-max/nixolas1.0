// App configuration - change the name here to rebrand the platform
export const APP_CONFIG = {
  name: 'SocialApp',
  tagline: 'Partilha os teus momentos com o mundo',
  description: 'A plataforma social moderna para partilhar momentos, histórias e conexões.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
  theme: {
    primaryColor: '#a855f7',
    secondaryColor: '#f97316',
    gradient: 'linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%)',
  },
  limits: {
    maxPostLength: 2200,
    maxBioLength: 150,
    maxUsernameLength: 30,
    minUsernameLength: 3,
    maxCommentLength: 500,
    usernameChangeCooldownSeconds: 30,
    maxPostImages: 10,
    maxFileSizeMB: 50,
    storyDurationHours: 24,
  },
  storage: {
    avatarsBucket: 'avatars',
    coversBucket: 'covers',
    postsBucket: 'posts',
    storiesBucket: 'stories',
    videosBucket: 'videos',
  },
  pagination: {
    feedPageSize: 12,
    profilePageSize: 18,
    notificationsPageSize: 20,
    searchPageSize: 20,
  },
}

export type AppConfig = typeof APP_CONFIG
