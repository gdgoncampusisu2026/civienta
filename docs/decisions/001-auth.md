# 001 - Civienta giriş yöntemi

Date: 2026-11-29
Status: accepted

## Context

İstinye Üniversitesi öğrencilerinin okul hesaplarıyla Civienta’ya giriş
yapabilmesi gerekiyor. Microsoft Entra uygulama kayıt sayfası iki okul
hesabıyla denendi. Her iki denemede de `401` erişim hatası alındı.
Uygulama kaydı oluşturulamadığı için Microsoft ile giriş test edilemedi.

## Options

1. **Microsoft ile giriş:** Uygulama kaydı için gereken erişim sağlanamadı.
2. **Firebase ile e-posta ve şifreyle giriş:** Kayıt formu okul e-postasını
   kontrol eder. Kullanıcı, giriş yapmadan önce e-posta adresini doğrular.

## Decision

Firebase ile okul e-postası ve şifre kullanılarak giriş yapılması kabul
edildi. Prototip testinde kayıt formu okul dışı adresi reddetti ve e-posta
doğrulanmadan girişe izin vermedi.

Doğrulama e-postası karantinadan çıkarıldıktan sonra bağlantı çalıştı.
Gerçek okul hesabıyla giriş başarılı oldu ve `email_verified: true`
sonucu görüldü.

## Consequences

Okulun Microsoft 365 sistemi doğrulama ve şifre sıfırlama e-postalarını
karantinaya aldı. Önceki doğrulama bağlantısının neden geçersiz olduğu
bilinmiyor.

Şifre sıfırlama e-postası karantinadan çıkarıldıktan sonra ulaştı.
Firebase, bağlantının süresinin dolduğunu veya daha önce kullanıldığını
bildirdi. Kesin neden bilinmiyor ve yeni şifreyle giriş testi henüz
tamamlanmadı.

Kalan engel, öğrencilerin her e-posta için serbest bırakma talebi
göndermeden iletileri alabilmesi için üniversitenin Bilgi İşlem ekibinin
Firebase gönderenine izin vermesi.