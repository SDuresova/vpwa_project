import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { type AccessToken, DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import { manyToMany } from '@adonisjs/lucid/orm'                      // dekorátor @manyToMany
import type { ManyToMany } from '@adonisjs/lucid/types/relations'    // typ ManyToMany<...>
import Channel from '#models/channel'                                 // model Channel

// prihlasenie nickom alebo mailom
export default class User extends compose(UserSchema, withAuthFinder(hash, { uids: ['nickname', 'email'] })) {

  // robi tokeny pri logine
  static accessTokens = DbAccessTokensProvider.forModel(User)
  // token aktualneho requestu, zmaze ho pri logoute
  declare currentAccessToken?: AccessToken

  // ziskat cele meno
  get fullName() {
    return `${this.firstName} ${this.lastName}`.trim()
  }

  // ziskat inicialy
  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }

  // spojovacia tabulka channel_members
  @manyToMany(() => Channel, {
    pivotTable: 'channel_members',
    pivotColumns: ['invited', 'invitation_read', 'pinned'],   // pozvanka
  })
  declare channels: ManyToMany<typeof Channel>
}
