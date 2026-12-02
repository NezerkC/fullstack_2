import { describe, expect, it } from 'vitest'
import { makeJwt } from '../test/jwtHelper'
import {
  extractUserFromToken,
  getTokenRemainingMs,
  isTokenExpired,
  parseJwtPayload,
} from './jwt'

describe('jwt utilities', () => {
  it('parses valid JWT payloads including UTF-8 characters', () => {
    const token = makeJwt({ sub: 'matías.lagos', roles: ['ROLE_CLIENTE'], exp: 2000000000 })
    const payload = parseJwtPayload(token)

    expect(payload).toMatchObject({
      sub: 'matías.lagos',
      roles: ['ROLE_CLIENTE'],
      exp: 2000000000,
    })
  })

  it('returns null for empty or malformed tokens', () => {
    expect(parseJwtPayload('')).toBeNull()
    expect(parseJwtPayload(null)).toBeNull()
    expect(parseJwtPayload('only.two')).toBeNull()
    expect(parseJwtPayload('a.!!!invalid-base64!!!.c')).toBeNull()
  })

  it('evaluates token expiration accurately against current time', () => {
    const nowMs = 1_700_000_000_000
    const pastToken = makeJwt({ sub: 'admin', exp: Math.floor(nowMs / 1000) - 10 })
    const exactToken = makeJwt({ sub: 'admin', exp: Math.floor(nowMs / 1000) })
    const futureToken = makeJwt({ sub: 'admin', exp: Math.floor(nowMs / 1000) + 300 })
    const noExpToken = makeJwt({ sub: 'admin' })

    expect(isTokenExpired(pastToken, nowMs)).toBe(true)
    expect(isTokenExpired(exactToken, nowMs)).toBe(true)
    expect(isTokenExpired(futureToken, nowMs)).toBe(false)
    expect(isTokenExpired(noExpToken, nowMs)).toBe(false)
    expect(isTokenExpired('corrupt-token', nowMs)).toBe(true)
  })

  it('computes remaining milliseconds before expiration', () => {
    const nowMs = 1_700_000_000_000
    const futureToken = makeJwt({ sub: 'admin', exp: Math.floor(nowMs / 1000) + 60 })
    const pastToken = makeJwt({ sub: 'admin', exp: Math.floor(nowMs / 1000) - 60 })
    const noExpToken = makeJwt({ sub: 'admin' })

    expect(getTokenRemainingMs(futureToken, nowMs)).toBe(60_000)
    expect(getTokenRemainingMs(pastToken, nowMs)).toBe(0)
    expect(getTokenRemainingMs(noExpToken, nowMs)).toBeNull()
  })

  it('extracts user claims from roles array or single role string', () => {
    const multiRoleToken = makeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      email: 'admin@sonidovivo.cl',
      clienteId: 4,
    })
    const singleRoleToken = makeJwt({
      username: 'vendedor',
      role: 'ROLE_VENDEDOR',
      customerId: 2,
    })

    expect(extractUserFromToken(multiRoleToken)).toEqual({
      username: 'admin',
      roles: ['ROLE_ADMIN'],
      email: 'admin@sonidovivo.cl',
      clienteId: 4,
    })
    expect(extractUserFromToken(singleRoleToken)).toEqual({
      username: 'vendedor',
      roles: ['ROLE_VENDEDOR'],
      email: null,
      clienteId: 2,
    })
    expect(extractUserFromToken('invalid')).toBeNull()
  })
})
