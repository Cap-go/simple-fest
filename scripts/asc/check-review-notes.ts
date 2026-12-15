import { ok } from './client'
import { reviewNotes } from './review-notes'
import { version } from '../../package.json'

const app = (await ok('GET', '/v1/apps?filter[bundleId]=ee.forgr.festivalscan')).data[0]
if (!app) throw new Error('Simple Fest is missing from App Store Connect')
const versions = await ok('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${encodeURIComponent(version)}`)
const target = versions.data[0]
if (target?.attributes.versionString !== version) throw new Error(`Prepare iOS ${version} in App Store Connect first`)
const detail = await ok('GET', `/v1/appStoreVersions/${target.id}/appStoreReviewDetail`)
if (!detail.data?.attributes.notes?.replaceAll('\r\n', '\n').includes(reviewNotes)) {
  throw new Error(`Add the current scripts/asc/review-notes.ts text to App Review Information for iOS ${version} before releasing`)
}
console.log(`Verified iOS ${version} App Review notes`)
