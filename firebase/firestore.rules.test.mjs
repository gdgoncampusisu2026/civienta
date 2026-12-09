import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, orderBy, query,
  increment, serverTimestamp, setDoc, startAfter, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import config from './firebase.json' with { type: 'json' };

const ownerId = 'fixture-owner';
const otherId = 'fixture-other';
const newUserId = 'fixture-new';
const ownerEmail = 'ornek.sahip@stu.istinye.edu.tr';
const ownerProfile = { displayName: 'Örnek Öğrenci', email: ownerEmail, role: 'student' };
const newProfile = { displayName: 'Örnek Yeni Öğrenci' };

let environment;

function schoolAccount(uid = ownerId) {
  return environment.authenticatedContext(uid, { email: ownerEmail, email_verified: true }).firestore();
}

before(async () => {
  environment = await initializeTestEnvironment({
    projectId: 'demo-civienta',
    firestore: config.emulators.firestore,
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', ownerId), ownerProfile);
  });
});

after(async () => {
  await environment?.cleanup();
});

test('doğrulanmış okul hesabı profil okuyabilir ve profilleri listeleyebilir', async () => {
  const db = schoolAccount(otherId);
  const profile = await assertSucceeds(getDoc(doc(db, 'users', ownerId)));
  assert.deepEqual(profile.data(), ownerProfile);
  const users = await assertSucceeds(getDocs(collection(db, 'users')));
  assert.equal(users.size, 1);
});

test('Microsoft sağlayıcısıyla giren okul hesabı email_verified false olsa da okuyabilir ve kendi profilini yazabilir', async () => {
  const msDb = environment.authenticatedContext(newUserId, {
    email: '220911758@stu.istinye.edu.tr',
    email_verified: false,
    firebase: { sign_in_provider: 'microsoft.com' },
  }).firestore();

  const existing = await assertSucceeds(getDoc(doc(msDb, 'users', ownerId)));
  assert.deepEqual(existing.data(), ownerProfile);
  const users = await assertSucceeds(getDocs(collection(msDb, 'users')));
  assert.equal(users.size, 1);

  const ownProfile = doc(msDb, 'users', newUserId);
  await assertSucceeds(setDoc(ownProfile, newProfile));
  await assertSucceeds(updateDoc(ownProfile, { bio: 'Microsoft giriş testi' }));
});

test('oturum açmayan kullanıcı profilleri okuyamaz veya listeleyemez', async () => {
  const db = environment.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'users', ownerId)));
  await assertFails(getDocs(collection(db, 'users')));
});

const invalidSchoolAccounts = [
  ['farklı alan adı', { email: 'ornek.sahip@example.invalid', email_verified: true }],
  ['benzer alan adı', { email: 'ornek.sahip@notstu.istinye.edu.tr', email_verified: true }],
  ['alan adından sonra ek', { email: 'ornek.sahip@stu.istinye.edu.tr.example.invalid', email_verified: true }],
  ['doğrulanmamış e-posta', { email: ownerEmail, email_verified: false }],
  ['eksik doğrulama alanı', { email: ownerEmail }],
  ['eksik e-posta', { email_verified: true }],
  [
    'Microsoft okul dışı adres',
    {
      email: 'disari@gmail.com',
      email_verified: false,
      firebase: { sign_in_provider: 'microsoft.com' },
    },
  ],
  [
    'Microsoft personel adresi',
    {
      email: 'personel@istinye.edu.tr',
      email_verified: false,
      firebase: { sign_in_provider: 'microsoft.com' },
    },
  ],
  [
    'Microsoft dışı sağlayıcı (doğrulanmamış okul e-postası)',
    {
      email: ownerEmail,
      email_verified: false,
      firebase: { sign_in_provider: 'google.com' },
    },
  ],
];

for (const [description, claims] of invalidSchoolAccounts) {
  test(`okul hesabı okuması reddedilir (${description})`, async () => {
    const db = environment.authenticatedContext(ownerId, claims).firestore();
    await assertFails(getDoc(doc(db, 'users', ownerId)));
    await assertFails(getDocs(collection(db, 'users')));
  });

  test(`sahibin profil oluşturması reddedilir (${description})`, async () => {
    const db = environment.authenticatedContext(newUserId, claims).firestore();
    await assertFails(setDoc(doc(db, 'users', newUserId), newProfile));
  });

  test(`sahibin profil güncellemesi reddedilir (${description})`, async () => {
    const db = environment.authenticatedContext(ownerId, claims).firestore();
    await assertFails(updateDoc(doc(db, 'users', ownerId), { bio: 'Örnek biyografi' }));
  });
}

test('sahip, korunan alanlar olmadan kendi profilini oluşturabilir', async () => {
  const profile = doc(schoolAccount(newUserId), 'users', newUserId);
  await assertSucceeds(setDoc(profile, newProfile));
  assert.deepEqual((await getDoc(profile)).data(), newProfile);
});

test('sahip kendi profilindeki düzenlenebilir alanları güncelleyebilir', async () => {
  const profile = doc(schoolAccount(), 'users', ownerId);
  await assertSucceeds(updateDoc(profile, { bio: 'Örnek biyografi' }));
  assert.deepEqual((await getDoc(profile)).data(), { ...ownerProfile, bio: 'Örnek biyografi' });
});

test('başka kullanıcı profil oluşturamaz veya güncelleyemez', async () => {
  const db = schoolAccount(otherId);
  await assertFails(setDoc(doc(db, 'users', newUserId), newProfile));
  await assertFails(updateDoc(doc(db, 'users', ownerId), { bio: 'Örnek biyografi' }));
});

test('oturum açmayan kullanıcı profil oluşturamaz veya güncelleyemez', async () => {
  const db = environment.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(db, 'users', newUserId), newProfile));
  await assertFails(updateDoc(doc(db, 'users', ownerId), { bio: 'Örnek biyografi' }));
});

for (const [field, value] of [['role', 'admin'], ['email', 'ornek.degisiklik@stu.istinye.edu.tr']]) {
  test(`sahip profil oluştururken ${field} yazamaz`, async () => {
    const profile = doc(schoolAccount(newUserId), 'users', newUserId);
    await assertFails(setDoc(profile, { ...newProfile, [field]: value }));
  });

  test(`sahip mevcut ${field} alanını değiştiremez veya silemez`, async () => {
    const profile = doc(schoolAccount(), 'users', ownerId);
    await assertFails(updateDoc(profile, { [field]: value }));
    await assertFails(updateDoc(profile, { [field]: deleteField() }));
  });

  test(`sahip yeni bir profile sonradan ${field} ekleyemez`, async () => {
    const profile = doc(schoolAccount(newUserId), 'users', newUserId);
    await assertSucceeds(setDoc(profile, newProfile));
    await assertFails(updateDoc(profile, { [field]: value }));
  });
}

test('istemci korunan alanları içeren profilin üzerine yazamaz veya profili silemez', async () => {
  const profile = doc(schoolAccount(), 'users', ownerId);
  await assertFails(setDoc(profile, newProfile));
  await assertFails(deleteDoc(profile));
});

function listingData(overrides = {}) {
  return {
    ownerId, ownerType: 'club', orgName: 'Örnek Kulüp', title: 'Örnek İlan',
    description: 'Örnek açıklama', requiredSkills: ['react'], niceToHaveSkills: [],
    duration: 'short', weeklyHours: 4, slots: 2, deadline: null, status: 'open',
    applicantCount: 0, createdAt: Timestamp.fromMillis(1), updatedAt: Timestamp.fromMillis(1),
    ...overrides,
  };
}

// İstemcinin gönderdiği geçerli ilan: tarihler sunucu saatidir.
function newListingData(overrides = {}) {
  return listingData({ createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...overrides });
}

async function seedListing(id, overrides) {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'listings', id), listingData(overrides));
  });
}

test('doğrulanmış okul hesabı açık ve kapalı ilan detayını okuyabilir', async () => {
  await seedListing('open');
  await seedListing('closed', { status: 'closed' });
  const db = schoolAccount(otherId);
  for (const id of ['open', 'closed']) {
    assert.equal((await assertSucceeds(getDoc(doc(db, 'listings', id)))).exists(), true);
  }
  assert.equal((await assertSucceeds(getDoc(doc(db, 'listings', 'missing')))).exists(), false);
});

test('taslak ilanı yalnız sahibi okuyabilir ve sorgulayabilir', async () => {
  await seedListing('draft', { status: 'draft' });
  const db = schoolAccount();
  const other = schoolAccount(otherId);
  await assertSucceeds(getDoc(doc(db, 'listings', 'draft')));
  await assertFails(getDoc(doc(other, 'listings', 'draft')));
  const drafts = query(collection(db, 'listings'), where('ownerId', '==', ownerId), where('status', '==', 'draft'));
  assert.equal((await assertSucceeds(getDocs(drafts))).size, 1);
  await assertFails(getDocs(collection(other, 'listings')));
});

const listingFilters = [where('ownerType', '==', 'club'), where('duration', '==', 'short'),
  where('requiredSkills', 'array-contains-any', ['react', 'firebase'])];

for (let mask = 0; mask < 8; mask += 1) {
  test(`açık ilan listesi sıralama ve filtrelerle okunabilir (${mask})`, async () => {
    await seedListing('older');
    await seedListing('newer', { createdAt: Timestamp.fromMillis(2) });
    await seedListing('draft', { status: 'draft' });
    const listings = collection(schoolAccount(otherId), 'listings');
    const feedFilters = [where('status', '==', 'open'),
      ...listingFilters.filter((_, index) => mask & (1 << index)), orderBy('createdAt', 'desc')];
    const result = await assertSucceeds(getDocs(query(listings, ...feedFilters, limit(10))));
    assert.deepEqual(result.docs.map(({ id }) => id), ['newer', 'older']);
    const next = await assertSucceeds(getDocs(query(listings, ...feedFilters, startAfter(result.docs[0]), limit(10))));
    assert.deepEqual(next.docs.map(({ id }) => id), ['older']);
  });
}

test('ilan formu null, eksik ya da Timestamp deadline ile kaydedilebilir', async () => {
  const listings = collection(schoolAccount(), 'listings');
  const data = newListingData();
  await assertSucceeds(addDoc(listings, data));
  await assertSucceeds(addDoc(listings, { ...data, deadline: Timestamp.fromMillis(3) }));
  const { deadline, ...withoutDeadline } = data;
  assert.equal(deadline, null);
  await assertSucceeds(addDoc(listings, withoutDeadline));
});

test('ilan oluşturma sahiplik ve geçerli alan değerleri gerektirir', async () => {
  const listings = collection(schoolAccount(), 'listings');
  for (const overrides of [{ ownerId: otherId }, { deadline: 'yarın' }, { applicantCount: 1 },
    { status: 'rejected' }, { ownerType: 'other' }, { duration: 'other' }, { slots: -1 }]) {
    await assertFails(addDoc(listings, newListingData(overrides)));
  }
});

test('doğrulanmamış ve okul dışı hesaplar ilan okuyamaz veya yazamaz', async () => {
  await seedListing('owned');
  for (const db of [environment.unauthenticatedContext().firestore(),
    environment.authenticatedContext(ownerId, invalidSchoolAccounts[0][1]).firestore(),
    environment.authenticatedContext(ownerId, { email: ownerEmail, email_verified: false }).firestore()]) {
    const listings = collection(db, 'listings');
    const owned = doc(listings, 'owned');
    await assertFails(getDoc(owned));
    await assertFails(getDocs(query(listings, where('status', '==', 'open'))));
    await assertFails(addDoc(listings, newListingData()));
    await assertFails(updateDoc(owned, { title: 'Yeni başlık', updatedAt: serverTimestamp() }));
    await assertFails(deleteDoc(owned));
  }
});

test('ilan sahibi düzenleyebilir ve kapatabilir, kimlik ve sayaç korunur', async () => {
  await seedListing('owned');
  const owned = doc(schoolAccount(), 'listings', 'owned');
  const update = (target, changes) => updateDoc(target, { ...changes, updatedAt: serverTimestamp() });
  await assertSucceeds(update(owned, { title: 'Yeni başlık', status: 'closed' }));
  for (const changes of [{ ownerId: otherId }, { createdAt: Timestamp.fromMillis(3) },
    { applicantCount: 1 }, { deadline: false }]) {
    await assertFails(update(owned, changes));
  }
  await assertFails(update(doc(schoolAccount(otherId), 'listings', 'owned'), { title: 'Başka başlık' }));
});

test('ilan tarihleri sunucu saati olmak zorunda', async () => {
  const listings = collection(schoolAccount(), 'listings');
  for (const time of [Timestamp.fromMillis(1), Timestamp.fromDate(new Date('2100-01-01'))]) {
    await assertFails(addDoc(listings, newListingData({ createdAt: time })));
    await assertFails(addDoc(listings, newListingData({ updatedAt: time })));
  }
  await seedListing('owned');
  const owned = doc(listings, 'owned');
  await assertFails(updateDoc(owned, { title: 'Yeni başlık' }));
  await assertFails(updateDoc(owned, { title: 'Yeni başlık', updatedAt: Timestamp.fromDate(new Date('2100-01-01')) }));
});

const skillList = (length) => Array.from({ length }, (_, index) => `skill-${index}`);

test('ilan metin, liste ve sayı sınırlarının içinde kalabilir', async () => {
  const listings = collection(schoolAccount(), 'listings');
  await assertSucceeds(addDoc(listings, newListingData({
    orgName: 'a'.repeat(80), title: 'a'.repeat(80), description: 'a'.repeat(2000),
    requiredSkills: skillList(10), niceToHaveSkills: skillList(10), weeklyHours: 40, slots: 20,
  })));
});

const outOfBounds = [
  ['boş kurum adı', { orgName: '' }],
  ['uzun kurum adı', { orgName: 'a'.repeat(81) }],
  ['boş başlık', { title: '' }],
  ['uzun başlık', { title: 'a'.repeat(81) }],
  ['boş açıklama', { description: '' }],
  ['uzun açıklama', { description: 'a'.repeat(2001) }],
  ['gerekli beceri yok', { requiredSkills: [] }],
  ['çok gerekli beceri', { requiredSkills: skillList(11) }],
  ['çok tercih edilen beceri', { niceToHaveSkills: skillList(11) }],
  ['sıfır haftalık saat', { weeklyHours: 0 }],
  ['fazla haftalık saat', { weeklyHours: 41 }],
  ['sıfır kişi', { slots: 0 }],
  ['fazla kişi', { slots: 21 }],
];

for (const [description, overrides] of outOfBounds) {
  test(`sınır dışı ilan reddedilir (${description})`, async () => {
    const listings = collection(schoolAccount(), 'listings');
    await assertFails(addDoc(listings, newListingData(overrides)));
    await seedListing('owned');
    await assertFails(updateDoc(doc(listings, 'owned'), { ...overrides, updatedAt: serverTimestamp() }));
  });
}

test('ilanı sahibi ve yönetici silebilir, diğer öğrenciler silemez', async () => {
  await seedListing('owned');
  await seedListing('admin-delete');
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', 'fixture-admin'), { role: 'admin' });
    await setDoc(doc(context.firestore(), 'users', otherId), { role: 'student' });
  });
  await assertFails(deleteDoc(doc(schoolAccount(otherId), 'listings', 'owned')));
  await assertSucceeds(deleteDoc(doc(schoolAccount(), 'listings', 'owned')));
  await assertSucceeds(deleteDoc(doc(schoolAccount('fixture-admin'), 'listings', 'admin-delete')));
});

const applicationListingId = 'fixture-application-listing';
const applicationId = `${applicationListingId}_${otherId}`;
const completion = { approvedAt: serverTimestamp(), roleTitle: 'Geliştirici', note: 'Örnek katkı' };

function applicationData(applicantId, changes = {}) {
  return {
    listingId: applicationListingId, applicantId, listingOwnerId: ownerId,
    listingTitle: 'Örnek İlan', message: 'Özel başvuru mesajı', status: 'pending',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...changes,
  };
}

function submitApplication(db, applicantId, { id = `${applicationListingId}_${applicantId}`,
  changes = {}, counter = { applicantCount: increment(1), updatedAt: serverTimestamp() } } = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'applications', id), applicationData(applicantId, changes));
  batch.update(doc(db, 'listings', applicationListingId), counter);
  return batch.commit();
}

test('açık ilana başvuru ile sayaç tek batch içinde güncellenir', async () => {
  await seedListing(applicationListingId);
  const db = schoolAccount(otherId);
  const application = doc(db, 'applications', applicationId);
  const listing = doc(db, 'listings', applicationListingId);
  await assertFails(setDoc(application, applicationData(otherId)));
  await assertFails(updateDoc(listing, { applicantCount: increment(1) }));
  await assertSucceeds(submitApplication(db, otherId));
  assert.equal((await getDoc(application)).get('status'), 'pending');
  assert.equal((await getDoc(listing)).get('applicantCount'), 1);
  await assertFails(submitApplication(db, otherId));
  await assertFails(updateDoc(listing, { applicantCount: increment(1) }));
  assert.equal((await getDoc(listing)).get('applicantCount'), 1);
});

test('başvuru sayacı başka ilan alanlarıyla veya yanlış miktarda değiştirilemez', async () => {
  await seedListing(applicationListingId);
  const db = schoolAccount(otherId);
  for (const counter of [{ applicantCount: increment(2) },
    { applicantCount: increment(1), title: 'Yeni başlık' }, { updatedAt: serverTimestamp() }]) {
    await assertFails(submitApplication(db, otherId, { counter }));
  }
  assert.equal((await getDoc(doc(db, 'listings', applicationListingId))).get('applicantCount'), 0);
});

test('başvuru sayacı yalnız sunucu zamanıyla güncellenir', async () => {
  await seedListing(applicationListingId);
  const db = schoolAccount(otherId);
  const listing = doc(db, 'listings', applicationListingId);
  for (const counter of [
    { applicantCount: increment(1) },
    { applicantCount: increment(1), updatedAt: Timestamp.fromMillis(1) },
    { applicantCount: increment(1), updatedAt: Timestamp.fromDate(new Date('2100-01-01T00:00:00Z')) },
  ]) {
    await assertFails(submitApplication(db, otherId, { counter }));
  }
  assert.equal((await getDoc(listing)).get('applicantCount'), 0);
  await assertSucceeds(submitApplication(db, otherId));
  const updated = await getDoc(listing);
  assert.equal(updated.get('applicantCount'), 1);
  assert(updated.get('updatedAt').toMillis() > 1);
});

test('başvuran kendi ilanına başvuramaz ve sahte başvuru alanları yazamaz', async () => {
  await seedListing(applicationListingId);
  const db = schoolAccount(otherId);
  await assertFails(submitApplication(schoolAccount(), ownerId));
  await assertFails(submitApplication(db, otherId, { id: 'wrong-id' }));
  for (const changes of [{ listingId: 'another-listing' }, { applicantId: ownerId },
    { listingOwnerId: otherId }, { listingTitle: 'Uydurma Başlık' },
    { status: 'accepted' }, { completion: {} }, { message: null }]) {
    await assertFails(submitApplication(db, otherId, { changes }));
  }
});

test('kapalı, taslak ve süresi geçmiş ilanlara başvurulamaz', async () => {
  for (const overrides of [{ status: 'closed' }, { status: 'draft' }, { deadline: Timestamp.fromMillis(1) }]) {
    await seedListing(applicationListingId, overrides);
    await assertFails(submitApplication(schoolAccount(otherId), otherId));
  }
});

test('okul dışı ve doğrulanmamış hesaplar başvuruları okuyamaz veya yazamaz', async () => {
  await seedListing(applicationListingId);
  await assertSucceeds(submitApplication(schoolAccount(otherId), otherId));
  const invalidAccounts = [invalidSchoolAccounts[0][1], { email: ownerEmail, email_verified: false }];
  const invalidApplicantDbs = invalidAccounts.map((claims) => environment.authenticatedContext(otherId, claims).firestore());
  for (const db of invalidApplicantDbs) {
    await assertFails(updateDoc(doc(db, 'applications', applicationId), { status: 'withdrawn', updatedAt: serverTimestamp() }));
  }
  for (const claims of invalidAccounts) {
    await assertFails(submitApplication(environment.authenticatedContext('new-student', claims).firestore(), 'new-student'));
  }
  const ownerContext = schoolAccount();
  await assertSucceeds(updateDoc(doc(ownerContext, 'applications', applicationId), { status: 'accepted', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(ownerContext, 'applications', applicationId), {
    status: 'completed', completion, message: deleteField(), updatedAt: serverTimestamp(),
  }));
  for (const db of invalidApplicantDbs) {
    await assertFails(getDoc(doc(db, 'applications', applicationId)));
  }
});

test('başvuruyu katılımcıları, tamamlanmış katkıyı okul hesabı okuyabilir', async () => {
  await seedListing(applicationListingId);
  const applicant = schoolAccount(otherId);
  const owner = schoolAccount();
  const observer = schoolAccount('fixture-observer');
  await assertSucceeds(submitApplication(applicant, otherId));
  const ownerApplication = doc(owner, 'applications', applicationId);
  const observerApplication = doc(observer, 'applications', applicationId);
  await assertSucceeds(getDoc(doc(applicant, 'applications', applicationId)));
  await assertSucceeds(getDoc(ownerApplication));
  await assertFails(getDoc(observerApplication));
  const myApplications = query(collection(applicant, 'applications'),
    where('applicantId', '==', otherId), orderBy('createdAt', 'desc'), limit(10));
  assert.equal((await assertSucceeds(getDocs(myApplications))).size, 1);
  const incoming = query(collection(owner, 'applications'), where('listingOwnerId', '==', ownerId),
    where('listingId', '==', applicationListingId), orderBy('createdAt', 'desc'), limit(10));
  assert.equal((await assertSucceeds(getDocs(incoming))).size, 1);
  const observerApplications = collection(observer, 'applications');
  await assertFails(getDocs(query(observerApplications, where('applicantId', '==', otherId))));
  await assertSucceeds(updateDoc(ownerApplication, { status: 'accepted', updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(ownerApplication, { status: 'completed', completion, message: deleteField(), updatedAt: serverTimestamp() }));
  const contributions = query(observerApplications, where('applicantId', '==', otherId),
    where('status', '==', 'completed'), orderBy('createdAt', 'desc'), limit(10));
  assert.equal((await assertSucceeds(getDocs(contributions))).size, 1);
  const result = await assertSucceeds(getDoc(observerApplication));
  assert.equal(result.get('message'), undefined);
  assert.equal(result.get('completion.roleTitle'), 'Geliştirici');
});

test('okul hesabı kendi var olmayan başvurusunu okuyabilir, okul dışı hesap okuyamaz ve başkasının başvurusu gizlidir', async () => {
  await seedListing(applicationListingId);
  const missingDoc = doc(schoolAccount(otherId), 'applications', applicationId);
  assert.equal((await assertSucceeds(getDoc(missingDoc))).exists(), false);

  for (const db of [
    environment.unauthenticatedContext().firestore(),
    environment.authenticatedContext(otherId, invalidSchoolAccounts[0][1]).firestore(),
    environment.authenticatedContext(otherId, { email: ownerEmail, email_verified: false }).firestore(),
  ]) {
    await assertFails(getDoc(doc(db, 'applications', applicationId)));
  }

  await assertSucceeds(submitApplication(schoolAccount(otherId), otherId));
  await assertFails(getDoc(doc(schoolAccount('fixture-observer'), 'applications', applicationId)));
});

test('var olmayan başvuru okuması yalnız kendi başvuru kimliğine izin verir, başka uid veya sonek çakışması reddedilir', async () => {
  await seedListing(applicationListingId);
  const observer = schoolAccount('fixture-observer');
  // Başka uid'li var olmayan kimlik okunamaz (yan kanal koruması).
  await assertFails(getDoc(doc(observer, 'applications', `${applicationListingId}_${otherId}`)));
  // Sonek çakışması: 'user-02', 'x_prefix-user-02' veya 'x_user-02-extra' kimliklerini okuyamaz.
  const suffixUser = schoolAccount('user-02');
  await assertFails(getDoc(doc(suffixUser, 'applications', `${applicationListingId}_prefix-user-02`)));
  await assertFails(getDoc(doc(suffixUser, 'applications', `${applicationListingId}_user-02-extra`)));
  await assertFails(getDoc(doc(suffixUser, 'applications', '_user-02')));
  // Kendi geçerli kimliği okunabilir ve belge olmadığı için false döner.
  assert.equal((await assertSucceeds(getDoc(doc(suffixUser, 'applications', `${applicationListingId}_user-02`)))).exists(), false);
});

test('yalnız ilan sahibi kabul veya ret verebilir, başvuran yalnız bekleyen başvuruyu çekebilir', async () => {
  await seedListing(applicationListingId);
  const applicant = schoolAccount(otherId);
  const owner = schoolAccount();
  await assertSucceeds(submitApplication(applicant, otherId));
  const applicantDoc = doc(applicant, 'applications', applicationId);
  const ownerDoc = doc(owner, 'applications', applicationId);
  for (const status of ['accepted', 'rejected']) {
    await assertFails(updateDoc(applicantDoc, { status, updatedAt: serverTimestamp() }));
  }
  await assertFails(updateDoc(ownerDoc, { status: 'withdrawn', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ownerDoc, { status: 'completed', completion, message: deleteField(), updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ownerDoc, { status: 'accepted', message: 'Başka mesaj', updatedAt: serverTimestamp() }));
  for (const changes of [{ listingId: 'new-id' }, { applicantId: ownerId },
    { listingOwnerId: otherId }, { listingTitle: 'Farklı başlık' }]) {
    await assertFails(updateDoc(ownerDoc, { status: 'accepted', updatedAt: serverTimestamp(), ...changes }));
  }
  await assertSucceeds(updateDoc(applicantDoc, { status: 'withdrawn', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ownerDoc, { status: 'accepted', updatedAt: serverTimestamp() }));
  const secondApplicant = 'another-student';
  await assertSucceeds(submitApplication(schoolAccount(secondApplicant), secondApplicant));
  await assertSucceeds(updateDoc(doc(owner, 'applications', `${applicationListingId}_${secondApplicant}`), {
    status: 'rejected', updatedAt: serverTimestamp(),
  }));
});

test('başvuran ve ilan sahibi dışındaki hesaplar veya girişsiz kullanıcı başvuruyu güncelleyemez', async () => {
  await seedListing(applicationListingId);
  await assertSucceeds(submitApplication(schoolAccount(otherId), otherId));
  const thirdPartyDoc = doc(schoolAccount('fixture-observer'), 'applications', applicationId);
  const unauthDoc = doc(environment.unauthenticatedContext().firestore(), 'applications', applicationId);
  for (const status of ['accepted', 'rejected']) {
    await assertFails(updateDoc(thirdPartyDoc, { status, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(unauthDoc, { status, updatedAt: serverTimestamp() }));
  }
});

test('tamamlanmış başvuru yalnız ilan sahibi tarafından ve özel mesaj silinerek oluşturulur', async () => {
  await seedListing(applicationListingId);
  await assertSucceeds(submitApplication(schoolAccount(otherId), otherId));
  const ownerDoc = doc(schoolAccount(), 'applications', applicationId);
  const applicantDoc = doc(schoolAccount(otherId), 'applications', applicationId);
  await assertSucceeds(updateDoc(ownerDoc, { status: 'accepted', updatedAt: serverTimestamp() }));
  const finish = { status: 'completed', completion, message: deleteField(), updatedAt: serverTimestamp() };
  await assertFails(updateDoc(applicantDoc, finish));
  await assertFails(updateDoc(ownerDoc, { status: 'completed', completion, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ownerDoc, { ...finish, completion: { ...completion, extra: true } }));
  await assertFails(updateDoc(ownerDoc, { ...finish, completion: { note: 'Eksik onay' } }));
  await assertFails(updateDoc(ownerDoc, { ...finish, applicantId: ownerId }));
  await assertSucceeds(updateDoc(ownerDoc, finish));
  await assertFails(updateDoc(ownerDoc, { status: 'rejected', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ownerDoc, { 'completion.note': 'Sonradan düzenleme', updatedAt: serverTimestamp() }));
  await assertFails(deleteDoc(ownerDoc));
});

test('başvuru oluşturma ve güncelleme tarihleri sunucu saati olmak zorunda', async () => {
  await seedListing(applicationListingId);
  const applicant = schoolAccount(otherId);
  const owner = schoolAccount();
  for (const time of [Timestamp.fromMillis(1), Timestamp.fromDate(new Date('2100-01-01'))]) {
    await assertFails(submitApplication(applicant, otherId, { changes: { createdAt: time } }));
    await assertFails(submitApplication(applicant, otherId, { changes: { updatedAt: time } }));
  }
  await assertSucceeds(submitApplication(applicant, otherId));
  const ownerDoc = doc(owner, 'applications', applicationId);
  const applicantDoc = doc(applicant, 'applications', applicationId);
  await assertFails(updateDoc(ownerDoc, { status: 'accepted' }));
  await assertFails(updateDoc(ownerDoc, { status: 'accepted', updatedAt: Timestamp.fromDate(new Date('2100-01-01')) }));
  await assertFails(updateDoc(applicantDoc, { status: 'withdrawn', updatedAt: Timestamp.fromMillis(1) }));
  await assertFails(updateDoc(ownerDoc, { status: 'accepted', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(ownerDoc, { status: 'accepted', updatedAt: serverTimestamp() }));
});

test('tamamlama onayı tarihinin sunucu saati olması gerekir', async () => {
  await seedListing(applicationListingId);
  await assertSucceeds(submitApplication(schoolAccount(otherId), otherId));
  const ownerDoc = doc(schoolAccount(), 'applications', applicationId);
  await assertSucceeds(updateDoc(ownerDoc, { status: 'accepted', updatedAt: serverTimestamp() }));
  for (const time of [Timestamp.fromMillis(1), Timestamp.fromDate(new Date('2100-01-01'))]) {
    await assertFails(updateDoc(ownerDoc, {
      status: 'completed',
      completion: { ...completion, approvedAt: time },
      message: deleteField(),
      updatedAt: serverTimestamp(),
    }));
  }
  await assertFails(updateDoc(ownerDoc, { status: 'completed', completion, message: deleteField() }));
  await assertFails(updateDoc(ownerDoc, {
    status: 'completed', completion, message: deleteField(), updatedAt: Timestamp.fromDate(new Date('2100-01-01')),
  }));
  await assertSucceeds(updateDoc(ownerDoc, {
    status: 'completed', completion, message: deleteField(), updatedAt: serverTimestamp(),
  }));
});

test('başvuru mesajı 500 karakter sınırını aşamaz', async () => {
  await seedListing(applicationListingId);
  const applicant = schoolAccount(otherId);
  await assertFails(submitApplication(applicant, otherId, { changes: { message: 'a'.repeat(501) } }));
  await assertSucceeds(submitApplication(applicant, otherId, { changes: { message: 'a'.repeat(500) } }));
});

const blockedPaths = [
  'notes/fixture-note',
  `notes/fixture-note/likes/${ownerId}`,
  `notes/fixture-note/reports/${ownerId}`,
  'listingVectors/fixture-listing',
  `userVectors/${ownerId}`,
  'unknown/fixture-document',
];

for (const path of blockedPaths) {
  test(`diğer koleksiyonlarda okuma ve yazma reddedilir (${path})`, async () => {
    const document = doc(schoolAccount(), path);
    await assertFails(getDoc(document));
    await assertFails(setDoc(document, { fixture: true }));
  });
}

// Profil formunun gönderdiği biçim.
function profileForm(overrides = {}) {
  return {
    displayName: 'Örnek Öğrenci', department: 'software-engineering', classYear: 3, bio: 'Örnek',
    skills: ['react'], links: { github: 'https://github.com/ornek' }, onboarded: true,
    updatedAt: serverTimestamp(), ...overrides,
  };
}

test('profil formu sınır değerlerle oluşturulabilir ve güncellenebilir', async () => {
  const profile = doc(schoolAccount(newUserId), 'users', newUserId);
  await assertSucceeds(setDoc(profile, profileForm({
    displayName: 'a'.repeat(60), classYear: 6, bio: 'a'.repeat(500),
    skills: Array.from({ length: 15 }, (_, index) => `skill-${index}`),
    links: { github: 'https://github.com/a', linkedin: 'https://linkedin.com/in/a', portfolio: 'https://example.org' },
    createdAt: serverTimestamp(),
  })));
  await assertSucceeds(updateDoc(profile, profileForm({ bio: '', links: {}, classYear: 1 })));
});

const invalidProfileFields = [
  ['boş ad', { displayName: '' }],
  ['uzun ad', { displayName: 'a'.repeat(61) }],
  ['boş bölüm', { department: '' }],
  ['metin olarak sınıf', { classYear: '3' }],
  ['sıfırıncı sınıf', { classYear: 0 }],
  ['yedinci sınıf', { classYear: 7 }],
  ['uzun biyografi', { bio: 'a'.repeat(501) }],
  ['çok beceri', { skills: Array.from({ length: 16 }, (_, index) => `skill-${index}`) }],
  ['liste olmayan beceri', { skills: 'react' }],
  ['https olmayan bağlantı', { links: { github: 'javascript:alert(1)' } }],
  ['bilinmeyen bağlantı', { links: { twitter: 'https://example.org' } }],
  ['uzun bağlantı', { links: { portfolio: `https://example.org/${'a'.repeat(500)}` } }],
  ['mantıksal olmayan onboarded', { onboarded: 'true' }],
  ['bilinmeyen alan', { verified: true }],
  ['istemci tarihi', { updatedAt: Timestamp.fromDate(new Date('2100-01-01')) }],
];

for (const [description, overrides] of invalidProfileFields) {
  test(`geçersiz profil alanı reddedilir (${description})`, async () => {
    const created = doc(schoolAccount(newUserId), 'users', newUserId);
    await assertFails(setDoc(created, profileForm(overrides)));
    await assertFails(updateDoc(doc(schoolAccount(), 'users', ownerId), profileForm(overrides)));
  });
}

test('profilin oluşturulma tarihi istemciden seçilemez ve sonradan değiştirilemez', async () => {
  const profile = doc(schoolAccount(newUserId), 'users', newUserId);
  await assertFails(setDoc(profile, profileForm({ createdAt: Timestamp.fromMillis(1) })));
  await assertSucceeds(setDoc(profile, profileForm({ createdAt: serverTimestamp() })));
  await assertFails(updateDoc(profile, { createdAt: serverTimestamp() }));
});
