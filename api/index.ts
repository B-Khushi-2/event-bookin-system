import { get, put, BlobPreconditionFailedError } from '@vercel/blob'
import { hostedApp } from '../backend/hosted.ts'

const prefix = process.env.VERCEL_ENV === 'production' ? 'seatloom' : 'seatloom-preview'
export default hostedApp(
  {
    async read(key) {
      const file = await get(prefix + '/' + key + '.sqlite', { access: 'private', useCache: false })
      if (!file) return
      if (file.statusCode !== 200) throw new Error('Cannot read private storage')
      return { etag: file.blob.etag, bytes: Buffer.from(await new Response(file.stream).arrayBuffer()) }
    },
    async save(key, bytes, etag) {
      try {
        await put(prefix + '/' + key + '.sqlite', bytes, {
          access: 'private',
          addRandomSuffix: false,
          allowOverwrite: !!etag,
          ifMatch: etag,
          contentType: 'application/octet-stream',
        })
        return true
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false
        throw error
      }
    },
  },
  process.env.SEATLOOM_ADMIN_PASSWORD,
)
