import type { HttpContext } from '@adonisjs/core/http'
import { sendMessage, listMessages } from '#services/message_service'
import { sendMessageValidator } from '#validators/message'

export default class MessagesController {
  // nacitaj spravy 
  async index({ auth, params }: HttpContext) {
    return listMessages(auth.getUserOrFail(), Number(params.id))
  }

  // odosli spravy
  async store({ auth, params, request }: HttpContext) {
    const { content } = await request.validateUsing(sendMessageValidator)
    return sendMessage(auth.getUserOrFail(), Number(params.id), content)
  }
}