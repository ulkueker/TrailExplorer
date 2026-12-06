<p align="center">
  <img src="docs/assets/banner.svg" alt="TrailExplorer" width="100%">
</p>

<p align="center">
  <strong>React · Node.js · SQLite · Leaflet · GeoJSON · Web Audio API</strong>
</p>

<p align="center">
  Akademik Yazılım Projesi | Coğrafi Bilgi Sistemleri | Yeni Nesil Web Teknolojileri
</p>

---

## 🌿 Proje Hakkında

**TrailExplorer**, doğa ve kültür yürüyüşleri için geliştirilen, çevrimdışı navigasyon ve etkileşimli mekânsal ses teknolojilerini bir araya getiren web tabanlı bir keşif platformudur.

İnternet bağlantısının sınırlı olduğu bölgelerde yürüyüşçülerin önceden indirilen haritalara erişmesini, rota hesaplamasını ve çevresindeki kültürel noktaları konuma duyarlı sesli anlatımlarla keşfetmesini amaçlar.

Proje, Akdeniz Üniversitesi Veri Analitiği ve Yönetimi Yüksek Lisans Programı kapsamında Yeni Nesil Web Teknolojileri dersi için geliştirilmiştir.

**Pilot bölge:** Korsan Koyu – Gelidonya Feneri, Kumluca / Antalya.

## 🎯 Projenin Amacı

- İnternet bağlantısına olan bağımlılığı azaltmak.
- Coğrafi verileri graf algoritmalarıyla işlemek.
- Çevrimdışı rota planlama ve navigasyon sağlamak.
- Kültürel keşif deneyimini üç boyutlu ses ile zenginleştirmek.
- Yeni nesil web teknolojilerini bütünleşik bir uygulamada kullanmak.

## ✨ Öne Çıkan Özellikler

| Özellik | Açıklama |
|---|---|
| 🗺️ Çevrimdışı Haritalar | GeoJSON ve Cache API ile internet bağlantısı olmadan vektör harita kullanımı |
| 🧭 Akıllı Rotalama | A* ve Dijkstra algoritmalarıyla yerel rota hesaplama |
| 🎧 Mekânsal Ses | HRTF teknolojisiyle üç boyutlu kültürel anlatım |
| 📍 GPS Navigasyonu | Konum takibi, rota ilerlemesi ve rotadan sapma tespiti |
| 🗣️ Sesli Yönlendirme | Türkçe sesli navigasyon ve dönüş bildirimleri |
| 🥾 Aktivite Takibi | Yürüyüş kaydetme, mesafe, süre, hız ve tempo analizi |
| 👥 Topluluk Rotaları | Rotaları kaydetme, keşfetme, favorilere ekleme ve paylaşma |
| 📂 GPX Entegrasyonu | GPX dosyalarını içe ve dışa aktarma |
| 📱 Responsive Tasarım | Mobil ve masaüstü ekranlara uyumlu kullanıcı arayüzü |


## Uygulama Ekran Görüntüleri

### Masaüstü Arayüzü

![Masaüstü Arayüzü](docs/assets/desktop.png)

### Mobil Arayüz

<p align="center">
  <img src="docs/assets/mobile.png" alt="Mobil Arayüz" width="320">
</p>

### Çevrimdışı Harita ve Rotalama

![Çevrimdışı Rotalama](docs/assets/offline-routing.png)

### Etkileşimli Mekânsal Ses Sistemi

![Mekânsal Ses Sistemi](docs/assets/spatial-audio.png)

---


## 📊 Proje Verileri ve Teknik Sonuçlar


| **121** | **25** | **669** | **1.352** |
|:---:|:---:|:---:|:---:|
| Coğrafi Nesne | Yol ve Patika | Graf Düğümü | Yönlü Graf Kenarı |
| **4** | **%65,25** | **%56,79** | **0** |
| Kültürel Nokta | Düğüm Ziyareti Azalması | JS Paketinde Küçülme | ESLint Hata ve Uyarı |


## 🏗️ Sistem Mimarisi

    TrailExplorer
    |
    +-- Kullanıcı Arayüzü
    |   +-- React ve Vite
    |   +-- Leaflet Harita Sistemi
    |   +-- Responsive Tasarım
    |
    +-- Sunucu ve Veri Yönetimi
    |   +-- Node.js ve Express
    |   +-- SQLite
    |   +-- OpenRouteService
    |
    +-- Çevrimdışı Teknolojiler
    |   +-- Service Worker
    |   +-- Cache API
    |   +-- GeoJSON
    |   +-- A* ve Dijkstra
    |
    +-- Konum ve Mekânsal Ses
        +-- Geolocation API
        +-- DeviceOrientation API
        +-- Web Audio API
        +-- HRTF

## 🧭 Çevrimdışı Keşif Deneyimi

| 01 | 02 | 03 | 04 |
|:---:|:---:|:---:|:---:|
| Haritayı İndir | Rotanı Seç | Keşfe Başla | Kültürü Dinle |
| Vektör haritayı ve ses paketini hazırla | Mevcut rotayı aç veya rota hesapla | GPS ile ilerlemeyi takip et | Kültürel noktaları mekânsal sesle keşfet |

Uygulama dosyaları, vektör haritaları, indirilen rotalar ve kültürel ses kayıtları ayrı önbellek alanlarında yönetilir.

## 📈 Algoritma Karşılaştırması

Çevrimdışı rotalama sisteminde OpenStreetMap yol ve patika verileri, düğümlerden ve yönlü kenarlardan oluşan bir graf yapısına dönüştürülmüştür.

A* ve Dijkstra algoritmaları aynı pilot güzergâh üzerinde karşılaştırılmıştır.

<p align="center">
  <img src="docs/assets/algorithm-performance.svg" alt="A yıldız ve Dijkstra algoritma karşılaştırması" width="100%">
</p>

| Algoritma | Hesaplanan Mesafe | Ziyaret Edilen Düğüm |
|---|---:|---:|
| Dijkstra | 4,173 km | 354 |
| A* | 4,173 km | 123 |

A* algoritması, bu örnek testte aynı rota mesafesini hesaplayarak yaklaşık **%65,25 daha az düğüm ziyaret etmiştir.**

Sonuçlar pilot veri setine ve ilgili test senaryosuna aittir.

## 🎧 Mekânsal Ses Teknolojisi

TrailExplorer, kültürel anlatımların yönünü kullanıcının GPS konumu ve cihaz yönü ile ilişkilendirir.

**GPS Konumu → Kültürel Nokta → Coğrafi Yön Hesabı → HRTF Ses Motoru**

Web Audio API ile oluşturulan ses motoru, kültürel anlatımların yönünü dinleyicinin cihaz yönüne göre günceller.

### Pilot Keşif Noktaları

| Keşif Noktası | Kategori |
|---|---|
| Korsan Koyu Seyir Noktası | Doğa ve Manzara |
| Likya Yolu Manzara Noktası | Doğa ve Manzara |
| Likya Yolu Bilgilendirme Noktası | Kültürel Bilgi |
| Gelidonya Feneri | Kültürel Miras |

Dört kültürel noktaya ait Türkçe ses kayıtları çevrimdışı kullanım için yerel olarak hazırlanmıştır.

## ⚡ Performans Optimizasyonu

Code Splitting yöntemiyle uygulamanın JavaScript paketleri ayrı modüllere bölünmüştür.

| Performans Metriği | Önce | Sonra |
|---|---:|---:|
| En Büyük JavaScript Paketi | 979,75 KB | 423,39 KB |
| Toplam JavaScript Boyutu | 979,75 KB | 979,14 KB |
| Paket Sayısı | 1 | 5 |
| Paket Boyutu Uyarısı | 1 | 0 |

**En büyük JavaScript paketinin boyutu %56,79 azaltılmıştır.**

Bu iyileştirme paket dağılımına ilişkindir. Gerçek uygulama açılış süresi ayrıca ölçülmemiştir.

## 🛠️ Kullanılan Teknolojiler

| Alan | Teknolojiler |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Node.js, Express |
| Veri Tabanı | SQLite |
| Coğrafi Bilgi Sistemleri | Leaflet, React Leaflet, OpenStreetMap, GeoJSON |
| Algoritmalar | A*, Dijkstra, Haversine |
| Çevrimdışı Sistem | Service Worker, Cache API |
| Mekânsal Ses | Web Audio API, HRTF |
| Sensörler | Geolocation API, DeviceOrientation API |
| Veri Görselleştirme | Recharts |
| Sesli Navigasyon | Speech Synthesis API |
| Dosya Yönetimi | GPX, XML |
| Versiyon Kontrolü | Git, GitHub |
| Kod Kalitesi | ESLint |

## ✅ Test ve Doğrulama

| Test | Sonuç |
|---|---|
| Production Build | ✅ Başarılı |
| ESLint | ✅ 0 hata, 0 uyarı |
| Çevrimdışı Uygulama Açılışı | ✅ Başarılı |
| Çevrimdışı Vektör Harita | ✅ Başarılı |
| A* ve Dijkstra | ✅ Başarılı |
| HRTF Ses Oynatma | ✅ Başarılı |
| Otomatik Kültürel Anlatım | ✅ Simülasyonda başarılı |
| DeviceOrientation | ✅ Tarayıcı simülasyonunda başarılı |
| Ses Öncelik Mekanizması | ✅ Birim testleri başarılı |
| Mobil Responsive Tasarım | ✅ 430 × 932 px tarayıcı testi başarılı |

## 📚 Teknik Dokümantasyon

Projenin ayrıntılı kurulum talimatları, matematiksel modelleri, sistem mimarisi, önbellek yönetimi ve test sonuçları aşağıdaki dokümanda bulunmaktadır.

**[Teknik Dokümantasyon ve Kurulum Kılavuzu](docs/TEKNIK-DOKUMANTASYON.md)**

## 🔭 Projenin Kapsamı

TrailExplorer, Gelidonya pilot bölgesine odaklanan akademik bir localhost prototipidir.

Gerçek arazi GPS testleri, fiziksel cihaz pusula doğruluğu ve ses önceliğinin gerçek oynatma sırasında doğrulanması gelecekteki çalışmalar kapsamındadır.

Uygulama profesyonel arazi güvenlik ve navigasyon sistemlerinin yerine geçmez.

## 🌍 Veri Kaynakları

- OpenStreetMap
- Overpass API
- OpenRouteService

OpenStreetMap verileri ODbL lisansı kapsamındadır.

[OpenStreetMap Telif ve Lisans Bilgileri](https://www.openstreetmap.org/copyright)

## 👩‍💻 Geliştirici

**Ülkü EKER**

Endüstri Mühendisi  
Veri Analitiği ve Yönetimi Yüksek Lisans Öğrencisi

İlgi Alanları:

- Veri Analitiği ve İş Zekâsı
- Yapay Zekâ ve Makine Öğrenmesi
- Coğrafi Veri Analizi
- Yazılım ve Süreç Geliştirme
- Yeni Nesil Web Teknolojileri

**GitHub:** [ulkueker](https://github.com/ulkueker)

---

<p align="center">
  <strong>TrailExplorer</strong><br>
  Akdeniz Üniversitesi | 2026<br>
  <em>Bağlantının bittiği yerde keşif devam eder.</em>
</p>