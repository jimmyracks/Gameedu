import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const keyLength = 64

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await scrypt(password, salt, keyLength)
  return `scrypt$${salt}$${Buffer.from(hash).toString('hex')}`
}

export async function verifyPassword(password, storedHash) {
  const [algorithm, salt, expectedHex] = storedHash.split('$')
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex || '')) {
    return false
  }

  const expected = Buffer.from(expectedHex, 'hex')
  const actual = Buffer.from(await scrypt(password, salt, keyLength))
  return timingSafeEqual(actual, expected)
}
