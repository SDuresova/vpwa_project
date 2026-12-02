import type { HttpContext } from '@adonisjs/core/http'
import { listChannels, deleteExpiredChannels, createChannel, deleteChannel, leaveChannel, joinChannel, invite, revoke, kick, listMembers } from '#services/channel_service'
import { createChannelValidator } from '#validators/channel'
import { joinChannelValidator } from '#validators/join'
import { inviteValidator } from '#validators/invite'
import Channel from '#models/channel'

export default class ChannelsController {
    // get zoznam mojich kanalov
    async index({ auth }: HttpContext) {
        const user = auth.getUserOrFail()  // prihlaseny user cez token
        return listChannels(user) // vrati kanaly usera 
    }

    // post /channels vytvor kanal
    async store({ auth, request }: HttpContext) {
        await deleteExpiredChannels()  // najskor zmazeme stare kanaly
        const { name, type } = await request.validateUsing(createChannelValidator) // pouzijeme nas validator na kanal
        return createChannel(auth.getUserOrFail(), name, type) // vytvorime kanal
    }


    // opustit kanal
    async leave({ auth, params }: HttpContext) {
        await leaveChannel(auth.getUserOrFail(), Number(params.id))  // params.id = ciselko z url
        return { message: 'Opustil si kanál.' }
    }

    // mazanie kanalu
    async destroy({ auth, params }: HttpContext) {
        await deleteChannel(auth.getUserOrFail(), Number(params.id))
        return { message: 'Kanál zrušený.' }
    }

    // join kanalu
    async join({ auth, request }: HttpContext) {
        const { name, type } = await request.validateUsing(joinChannelValidator)
        return joinChannel(auth.getUserOrFail(), name, type ?? 'public')
    }

    // invite do kanalu 
    async invite({auth, request, params}: HttpContext) {
        const {name} = await request.validateUsing(inviteValidator)
        const channel = await Channel.findOrFail(Number(params.id))
        return invite(auth.getUserOrFail(), channel, name)
    }

    // POST /channels/:id/revoke => /revoke nickName
    async revoke({ auth, request, params }: HttpContext) {
        const { name } = await request.validateUsing(inviteValidator)   // nick z body
        const channel = await Channel.findOrFail(Number(params.id))     // kanál z URL, inak 404
        return revoke(auth.getUserOrFail(), channel, name)
    }

    // POST /channels/:id/kick => /kick nickName
    async kick({ auth, request, params }: HttpContext) {
        const { name } = await request.validateUsing(inviteValidator)
        const channel = await Channel.findOrFail(Number(params.id))
        return kick(auth.getUserOrFail(), channel, name)
    }

    // GET /channels/:id/members => /list
    async members({ auth, params }: HttpContext) {
        return listMembers(auth.getUserOrFail(), Number(params.id))
    }
}