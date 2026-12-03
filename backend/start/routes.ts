import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'
const ChatController = () => import('#controllers/chat_controller')


router.get('/', () => {
  return { hello: 'world' }
})

router
  .group(() => {
    router
      .group(() => {
        router.post('signup', [controllers.NewAccount, 'store'])
        router.post('login', [controllers.AccessTokens, 'store'])
      })
      .prefix('auth')
      .as('auth')

    router 
      .group(() => {
        router.get('profile', [controllers.Profile, 'show'])
        router.patch('profile', [controllers.Profile, 'update'])
        router.post('logout', [controllers.AccessTokens, 'destroy'])
        router.patch('status', [controllers.Profile, 'status'])
        router.get('users', [controllers.Profile, 'users'])
      })
      .prefix('account')
      .as('profile')
      .use(middleware.auth())

    // messages  
    router
      .group(() => {
        router.get('/', [ChatController, 'index'])
        router.post('/action', [ChatController, 'action'])
        router.post('/messages', [ChatController, 'message'])
      })
      .prefix('chat')
      .use(middleware.auth())
    
    // channels 
    router
    .group(() => {
      router.get('/', [controllers.Channels, 'index'])
      router.post('/', [controllers.Channels, 'store'])
      router.post('/:id/leave', [controllers.Channels, 'leave'])
      router.delete('/:id', [controllers.Channels, 'destroy'])
      router.get('/:id/messages', [controllers.Messages, 'index'])
      router.post('/:id/messages', [controllers.Messages, 'store'])
      router.post('/join', [controllers.Channels, 'join'])
      router.post('/:id/invite', [controllers.Channels, 'invite'])
      router.post('/:id/revoke', [controllers.Channels, 'revoke'])
      router.post('/:id/kick', [controllers.Channels, 'kick'])
      router.get('/:id/members', [controllers.Channels, 'members'])
    })
    .prefix('channels')
    .use(middleware.auth())   // len prihlaseny


  })
  .prefix('/api/v1')
