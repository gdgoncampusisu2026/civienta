# 001 - Civienta giriş yöntemi

Date: 2026-11-29 (Güncelleme: 2026-12-09)
Status: accepted

## Context

İstinye Üniversitesi öğrencilerinin okul hesaplarıyla Civienta’ya giriş
yapabilmesi gerekiyor. İlk prototip aşamasında Microsoft Entra uygulama kayıt
sayfası iki okul hesabıyla denendi ve `401` erişim hatası alındığı için
geçici olarak e-posta + şifre akışı seçildi.

Ancak okulun Microsoft 365 sistemi, Firebase’in kendi adresinden gönderilen
doğrulama ve şifre sıfırlama e-postalarını DMARC / bileşik kimlik doğrulama
nedeniyle karantinaya aldı ve gönderen izin listesi (allow list) bu sorunu
çözmedi. Bunun üzerine üniversitenin Bilgi İşlem (BT) ekibinden tek-kiracılı
("Yalnızca kuruluş mailleri") Microsoft Entra uygulama kaydı alındı
(`tenant: 8f3fdacc-a839-4a7d-a9c8-36b7cb8df4a2`) ve `civienta-dev` projesinde
gerçek bir `@stu.istinye.edu.tr` öğrenci hesabıyla test edildi. Canlı testte
Firebase kimlik belirtecinde `email` alanının geldiği, `email_verified: false`
döndüğü ve `firebase.sign_in_provider: "microsoft.com"` olduğu doğrulandı.

## Options

1. **Tek-kiracı Microsoft Entra ile giriş (Firebase `OAuthProvider('microsoft.com')`):**
   Doğrulama e-postası gerektirmez; okul karantina engelini ortadan kaldırır.
2. **Firebase ile e-posta ve şifreyle giriş:** Kayıt formu okul e-postasını
   kontrol eder ve doğrulama e-postası gerektirir. Karantina engeli nedeniyle
   tek başına yeterli değildir.

## Decision

Giriş ve kayıt ekranlarına tek-kiracılı Microsoft Entra ile giriş (`signInWithPopup`,
`customParameters.tenant` ortam değişkeninden okunur) eklendi. Mevcut e-posta
ve şifre akışı şimdilik korunuyor (hibrit dönem).

Canlı testte Microsoft Entra belirtecinde `email_verified: false` geldiği için
hem `firebase/firestore.rules` içindeki `isSchoolAccount()` hem de istemci
doğrulama kontrolü (`isVerifiedSchoolUser`) şu kuralı uygular: e-posta
`@stu.istinye.edu.tr` ile bitmeli ve `email_verified == true` **veya**
`firebase.sign_in_provider == 'microsoft.com'` olmalıdır.

## Consequences

- **Güvenlik varsayımı:** Spark planındaki Firestore kurallarında Entra `tid`
  (tenant ID) kontrolü bulunmadığından `sign_in_provider == 'microsoft.com'`
  kabulünün güvenliği, Entra uygulama kaydının tek-kiracılı ("Yalnızca kuruluş
  mailleri") olarak yapılandırılmış olmasına bağlıdır (BT ekibi tarafından
  teyit edildi).
- **Hibrit hesap çakışması:** Mevcut e-posta + şifre akışı korunduğu için,
  aynı okul e-postasıyla daha önce şifreli hesap oluşturmuş bir kullanıcı
  Microsoft ile girmeye çalıştığında Firebase `auth/account-exists-with-different-credential`
  hatası döndürür; arayüz bu durumda kullanıcıya şifreli hesapla devam etmesini
  bildiren anlaşılır bir hata mesajı gösterir.
- **Karantina engelinin kalkması:** Microsoft ile girişte doğrulama e-postası
  gönderilmez; öğrenciler okul numarası tabanlı `@stu.istinye.edu.tr`
  hesaplarıyla doğrudan oturum açabilir.
