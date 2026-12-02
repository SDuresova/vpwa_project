import type { HttpContext } from '@adonisjs/core/http'
import { sendMessage, listMessages } from '#services/message_service'
import { sendMessageValidator } from '#validators/message'

export default class MessagesController {
  // nacitaj spravy 
  async index({ auth, params, request }: HttpContext) {
      const before = request.input('before')   // ?before=120 z URL, alebo undefined
      return listMessages(auth.getUserOrFail(), Number(params.id), before ? Number(before) : undefined)
  }

  // odosli spravy
  async store({ auth, params, request }: HttpContext) {
    const { content } = await request.validateUsing(sendMessageValidator)
    return sendMessage(auth.getUserOrFail(), Number(params.id), content)
  }
}