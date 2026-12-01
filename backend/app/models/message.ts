import { MessageSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export default class Message extends MessageSchema {
    // mapovanie komu patri sprava, kto je autor
    @belongsTo(() => User, { foreignKey: 'authorId' })
    declare author: BelongsTo<typeof User>
}