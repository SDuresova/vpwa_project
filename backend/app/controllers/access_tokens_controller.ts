import User from '#models/user'
import { loginValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import { publicProfile } from '#services/profile'

export default class AccessTokensController {
  // login 
  async store({ request }: HttpContext) {
    // kontrola, ze mame nick aj heslo
    const { nickname, password } = await request.validateUsing(loginValidator)


    const user = await User.verifyCredentials(nickname, password)  // overi ci uzivatel zadal dobre udaje
    user.status = 'online' // nastavi online stav
    await user.save() // ulozi do db
    const token = await User.accessTokens.create(user) // vyrobi token pre uzivatela

    return {
      user: publicProfile(user), // posle frontednu profil
      token: token.value!.release(), // posle samotny text tokenu
    }
  }

  async destroy({ auth }: HttpContext) {
    const user = auth.getUserOrFail() // najde usera podla tokenu
    user.status = 'offline' // offline status
    await user.save()
    if (user.currentAccessToken) {
      // zmaze token z db a prestane fungovat
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }

    return {
      // posle spravu do frontendu
      message: 'Logged out successfully',
    }
  }
}
