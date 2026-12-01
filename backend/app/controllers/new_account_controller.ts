import User from '#models/user'
import { signupValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import { publicProfile } from '#services/profile'
import { fail } from '#services/chat_service'

export default class NewAccountController {
  // zapne store pri post signup 
  async store({ request }: HttpContext) {
    // skontroluje data validatorom a ulozi jak novy objekt
    const { firstName, lastName, nickname, email, password } = await request.validateUsing(signupValidator)

    try {
      // vytvorenie usera do db, heslo zahashuje
      const user = await User.create({ firstName, lastName, nickname, email, password, status: 'online' })
      // vrati frontendu data usera bez hesla
      return { user: publicProfile(user) } 

    } catch (error) {
      // ak email alebo meno pouzite => chyba
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') fail('Nickname or email is already taken.', 409)
        
      throw error // adonis chyba
    }
  }
}
