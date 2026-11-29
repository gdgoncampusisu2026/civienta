# 001 - Civienta giriş yöntemi

Date: 2026-11-29
Owner: Melike Mete
Status: proposed

## Context

Öğrencilerin okul e-postalarıyla Civienta'ya giriş yapması gerekiyor.
Microsoft Entra uygulama kayıt sayfası iki okul hesabıyla denendi.
Her iki denemede de 401 erişim hatası alındığı için uygulama kaydı
oluşturulamadı ve Microsoft giriş testi yapılamadı.

## Options

1. Microsoft ile giriş. Uygulama kaydı için gerekli erişim sağlanamadı.
2. Firebase e-posta ve şifre girişi. Okul e-posta adresi kayıt sırasında
   kontrol edilir ve giriş için adresin doğrulanması gerekir.

## Decision

Prototipte Firebase e-posta ve şifre girişi kullanıldı.
Kayıt formu okul dışı e-posta adresini reddetti. Okul hesabı oluşturuldu
ve e-posta doğrulanmadan yapılan giriş denemesi uygulamada engellendi.

## Consequences

Doğrulama e-postası okulun Microsoft 365 karantinasında bulundu.
29 Kasım'da serbest bırakma talebi gönderildi ve yönetici onayı bekleniyor.
Doğrulanmış girişte `email_verified: true` kontrolü ve şifre sıfırlama
testi henüz tamamlanmadı.