import vine from '@vinejs/vine'

export const joinChannelValidator = vine.create({
  name: vine.string().trim().regex(/^[a-z0-9-]{1,64}$/),   // bez .unique(), kanál smie existovať
  type: vine.enum(['public', 'private']).optional(),        // optional = nemusí prísť
})