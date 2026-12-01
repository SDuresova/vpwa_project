import vine from '@vinejs/vine'

export const createChannelValidator = vine.create({
  // malé písmená, čísla, pomlčky; meno nesmie byť obsadené
  name: vine.string().trim().regex(/^[a-z0-9-]{1,64}$/).unique({ table: 'channels', column: 'name' }),
  // len public alebo private
  type: vine.enum(['public', 'private']),
})