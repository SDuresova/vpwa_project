import db from '@adonisjs/lucid/services/db'
import Channel from '#models/channel'
import User from '#models/user'
import { Exception } from '@adonisjs/core/exceptions'
import Ws from '#services/ws'

// zmaze kanal, ktody je neaktivny 30 dni
export async function deleteExpiredChannels() {
    await Channel.query()
        .where('last_message_at', '<', db.raw('UTC_TIMESTAMP() - INTERVAL 30 DAY'))
        .delete()
}

// zoznam kanalov usera, pozvanka on top
export async function listChannels(user: User) {
    await deleteExpiredChannels()

    const channels = await user
        .related('channels')                          // vsetky kanaly cez channel_members (M:N)
        .query()
        .orderBy('channel_members.invited', 'desc')   // pozvanky TRUE na vrchu
        .orderBy('channels.name')                     // abeceda order

    // clenovia vsetkych mojich kanalov naraz (frontend potrebuje memberIds)
    const ids = channels.map((c) => c.id)
    const members = ids.length
        ? await db
            .from('channel_members')
            .whereIn('channel_id', ids)
            .where('invited', false)
            .select('channel_id', 'user_id')
        : []

    return channels.map((channel) => ({
        id: channel.id,
        name: channel.name,
        type: channel.type,
        adminId: channel.adminId,                                       // id admina, frontend si porovna sam
        invited: Boolean(channel.$extras.pivot_invited),                // hodnota z channel_members
        invitationRead: Boolean(channel.$extras.pivot_invitation_read), // videl uz pozvanku?
        pinned: Boolean(channel.$extras.pivot_pinned),                  // pripnuty navrch?
        memberIds: members.filter((m) => m.channel_id === channel.id).map((m) => m.user_id), // clenovia tohto kanala
    }))
}

export async function createChannel(user: User, name: string, type: 'public' | 'private') {
    // vytvorit kanal
    const channel = await Channel.create({ name, type, adminId: user.id })

    // pridame tvorcu ako clena
    await user.related('channels').attach([channel.id])
    return channel
}

export async function leaveChannel(user: User, channelId: number) {
    const channel = await Channel.findOrFail(channelId)  // ak kanal nenajdeme, chyba

    // ak admina odchadza, kanal sa rusi
    if (channel.adminId === user.id) {
        // zisti memberov pred vymazom
        const members = await db.from('channel_members').where('channel_id', channel.id).select('user_id')
        await channel.delete()
        // upozorni userov, ze kanal zmizol
        notifyChannelsChanged(members.map((m) => m.user_id))
        return
    }

    // zmazanie usera v spojovacej tabulke (ODCHOD)
    await user.related('channels').detach([channel.id])
}


export async function deleteChannel(user: User, channelId: number) {
    const channel = await Channel.findOrFail(channelId) // hladame kanal

    if (channel.adminId !== user.id) { 
        throw new Exception('Len správca môže zrušiť kanál.', { status: 403 })  // ak user neni admin, nepojde
    }

    const members = await db.from('channel_members').where('channel_id', channel.id).select('user_id')
    await channel.delete()
    // upozorni userov, ze kanal zmizol
    notifyChannelsChanged(members.map((m) => m.user_id))
}

export async function requireMember(user: User, channelId: number) {
    const channel = await Channel.findOrFail(channelId) // najdi kanal

    const member = await db
    .from('channel_members')
    .where({ channel_id: channel.id, user_id: user.id, invited: false })
    .first() // zisti ci sme clen, invited = false

    if (!member) throw new Exception('Nie si členom tohto kanála.', { status: 403 }) // nie sme clen
    return channel // sme clen
}


export async function joinChannel(user: User, name: string, type: 'public' | 'private') {
    await deleteExpiredChannels()
    const channel = await Channel.findBy('name', name)   // najdi kanal

    // kanal neexistuje - vytvorime novy
    if (!channel) return createChannel(user, name, type)

    // ban check
    const banned = await db
        .from('channel_bans')
        .where({ channel_id: channel.id, user_id: user.id })
        .first()
    if (banned) throw new Exception('V tomto kanáli máš ban.', { status: 403 })

    // som uz member
    const member = await db
        .from('channel_members')
        .where({ channel_id: channel.id, user_id: user.id })
        .first()
    if (member) {
        if (member.invited) {
        // prijatie pozvanky do kanalu
        await db
            .from('channel_members')
            .where({ channel_id: channel.id, user_id: user.id })
            .update({ invited: false, invitation_read: true })
        }
        return channel
    }

    // ak je channel private, join nepojde
    if (channel.type === 'private') {
        throw new Exception('Do súkromného kanála ťa musí pozvať správca.', { status: 403 })
    }

    // verejny channel, pripoj ma
    await user.related('channels').attach([channel.id])
    return channel
}

async function banRemove(bannedUser: User, channel: Channel) {
    // vymazeme mu ban
    await db
        .from('channel_bans')
        .where({ channel_id: channel.id, user_id: bannedUser.id })
        .delete()
    // vymazeme stare hlasy za kick, aby mu po navrate nestacil 1 hlas na novy ban
    await db
        .from('channel_kick_votes')
        .where({ channel_id: channel.id, target_id: bannedUser.id })
        .delete()
    // pripojime ho
    await bannedUser.related('channels').attach({
        [channel.id]: { invited: true, invitation_read: false, pinned: true },
    })
}

export async function invite(user: User, channel: Channel, name: string) {
    const invitedUser = await User.findBy('nickname', name)   // najdi pozvaneho usera

    // velmi nepravdepodobne
    if(!channel) { throw new Exception("Channel neexistuje",{status: 403})}

    // pozvany neexistuje
    if(!invitedUser) { throw new Exception("Pozivatel neexsituje", {status: 403})}

    const banned = await db // kontrola ci nema pozvany ban
        .from('channel_bans')
        .where({ channel_id: channel.id, user_id: invitedUser.id })
        .first() 


    // unban, plati pre private aj public channel
    if (channel.adminId === user.id && banned) {
        await banRemove(invitedUser, channel) // vymaz banu
        return { message: `Odbanoval si @${invitedUser.nickname}.` } 
    } else if (banned) {
        throw new Exception("Unban moze dat len spravca", {status: 403})
    }

    // check ci uz pozvany nie je v kanali
    const alreadyMember = await db
        .from('channel_members')
        .where({ channel_id: channel.id, user_id: invitedUser.id })
        .first()
    if (alreadyMember) { throw new Exception("Pouzivatel uz je v kanali alebo ma pozvanku", {status: 409})}

    // logika pre private
    if (channel.type === 'private') {
        // spravca check
        if (user.id !== channel.adminId) {
            throw new Exception("Do private kanalu moze pozvat len spravca", {status: 403})
        }

        // invited true, nech to je pozvnaka
        await invitedUser.related('channels').attach({
            [channel.id]: { invited: true, invitation_read: false, pinned: true },
        }) // pripojime ho do channelu
        return { message: `Pozval si @${invitedUser.nickname}.` }
    } 

    // check ci sme member
    const membership = await requireMember(user, channel.id)
    if (!membership) { throw new Exception("nie sme clen kanalu, nemozeme robit invite", {status: 403})}

    // pozvanie
    await invitedUser.related('channels').attach({
        [channel.id]: { invited: true, invitation_read: false, pinned: true },
    })

    notifyChannelsChanged([invitedUser.id]) // socket notify user
    return { message: `Pozval si @${invitedUser.nickname}.` }
}

export async function revoke(user: User, channel: Channel, name: string) {
    const invitedUser = await User.findBy('nickname', name) // najdi usera
    // uzivatel neexsituje
    if(!invitedUser) { throw new Exception("Pozivatel neexsituje", {status: 404}) } // ZMENA: zatvorka

    // revoke len v private
    if(channel.type !== 'private') { throw new Exception("Revoke je len pre private kanal, pouzi /kick", {status: 400}) }

    // command zadal neadmin
    if(channel.adminId !== user.id) { throw new Exception("Revoke moze len admin", {status: 403}) }

    // nie sam seba
    if(invitedUser.id === user.id) { throw new Exception("Na odchod pouzi /cancel", {status: 400}) }

    // kontrola ci je member
    const member = await db.from('channel_members').where({ channel_id: channel.id, user_id: invitedUser.id }).first()

    // uzivatel nie je clen kanalu
    if(!member) { throw new Exception("Pouzivatel musi byt clen kanalu", {status: 404}) }

    await invitedUser.related('channels').detach([channel.id]) // vymazeme clena :P 

    notifyChannelsChanged([invitedUser.id]) // socket notify user

    return { message: `Odobral si @${invitedUser.nickname}.` }
}

export async function kick(user: User, channel: Channel, name: string) {
    const invitedUser = await User.findBy('nickname', name)   // najdi pozvaneho usera

    // uzivatel neexsituje
    if(!invitedUser) { throw new Exception("Pozivatel neexsituje", {status: 404}) } // ZMENA: zatvorka

    // kick len v public
    if(channel.type !== 'public') { throw new Exception("Kick je len pre public kanal, pouzi /revoke", {status: 400}) }

    // ja musim byt clen
    await requireMember(user, channel.id)

    // nie sam seba, nie admina
    if(invitedUser.id === user.id) { throw new Exception("Na odchod pouzi /cancel", {status: 400}) }
    if(invitedUser.id === channel.adminId) { throw new Exception("Spravcu nemozes vyhodit", {status: 403}) }

    // je ciel member?
    const member = await db.from('channel_members').where({ channel_id: channel.id, user_id: invitedUser.id }).first()

    // uzivatel nie je clen kanalu
    if(!member) { throw new Exception("Pouzivatel musi byt clen kanalu", {status: 404}) }

    // ak je admin, tak banuje hned
    if(channel.adminId === user.id) {
        await db.table('channel_bans').insert({ channel_id: channel.id, user_id: invitedUser.id })
        await invitedUser.related('channels').detach([channel.id]) // vymazeme clena :P  // ZMENA: invitedUser
        return { message: `@${invitedUser.nickname} ma ban.` }
    }

    // check ci som uz hlasoval
    const voteKey = { channel_id: channel.id, target_id: invitedUser.id, voter_id: user.id }
    const alreadyVoted = await db.from('channel_kick_votes').where(voteKey).first()
    if(alreadyVoted) { throw new Exception("Uz si hlasoval", {status: 409}) }

    // najprv zapiseme hlas, az potom spocitame
    await db.table('channel_kick_votes').insert(voteKey)

    const result = await db
                            .from("channel_kick_votes")
                            .where({channel_id: channel.id, target_id: invitedUser.id}) 
                            .count('* as total')   // SELECT COUNT(*) AS total ...
                            .first() // 1 riadok
    const kick_count = Number(result.total) // castnut na cislo

    // 3 hlasy = ban
    if (kick_count >= 3) {
        // ban
        await db.table('channel_bans').insert({ channel_id: channel.id, user_id: invitedUser.id })
        await invitedUser.related('channels').detach([channel.id]) // vymazeme clena :P 
        return { message: `@${invitedUser.nickname} ma ban (3/3).` }
    }

    notifyChannelsChanged([invitedUser.id]) // socket notify user

    return { message: `Hlas zaznamenany (${kick_count}/3).` }
}

// zoznam clenov kanela
export async function listMembers(user: User, channelId: number) {
  const channel = await requireMember(user, channelId)   // nie som clen => 403

  const members = await db
    .from('users')
    .join('channel_members', 'users.id', 'channel_members.user_id')   
    .where('channel_members.channel_id', channel.id)                  
    .where('channel_members.invited', false)                       
    .select('users.id', 'users.nickname', 'users.status') 

  // najdi spravcu
  return members.map((member) => ({ ...member, isAdmin: member.id === channel.adminId }))
}

// zmenili sa kanaly, refreshers
function notifyChannelsChanged(userIds: number[]) {
  for (const id of userIds) {
    Ws.io.to(`user:${id}`).emit('channels:changed')
  }
}