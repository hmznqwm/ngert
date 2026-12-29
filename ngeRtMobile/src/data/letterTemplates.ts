import { TemplateItem } from '../types/letterTypes';

export interface LocalTemplateDefinition extends TemplateItem {
  documentTitle: string;
  introText: string;
  closingText: string;
}

export const localLetterTemplates: LocalTemplateDefinition[] = [
  {
    id: 1,
    code: 'suratPengantar',
    name: 'Surat Pengantar Warga',
    description: 'Pengantar administrasi KTP, KK, SKCK, atau keperluan ke kelurahan',
    documentTitle: 'SURAT PENGANTAR',
    introText:
      'Yang bertanda tangan di bawah ini, Ketua RT {{rtNumber}} / RW {{rwNumber}} Kelurahan/Desa {{villageName}}, Kecamatan {{districtName}}, {{cityName}}, menerangkan dengan sebenarnya bahwa:',
    closingText:
      'Orang tersebut di atas adalah benar warga di lingkungan RT {{rtNumber}} / RW {{rwNumber}}. Demikian surat pengantar ini dibuat agar dapat dipergunakan sebagaimana mestinya.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'fullName', label: 'Nama lengkap', fieldType: 'text', placeholder: 'Sesuai KTP', required: true },
      { key: 'nik', label: 'NIK', fieldType: 'number', placeholder: '16 digit NIK', required: true },
      { key: 'birthPlaceDate', label: 'Tempat, tanggal lahir', fieldType: 'text', placeholder: 'Contoh: Malang, 14 Mei 1992', required: true },
      { key: 'gender', label: 'Jenis kelamin', fieldType: 'select', placeholder: 'Pilih jenis kelamin', required: true, options: ['Laki-laki', 'Perempuan'] },
      { key: 'religion', label: 'Agama', fieldType: 'text', placeholder: 'Contoh: Islam', required: true },
      { key: 'occupation', label: 'Pekerjaan', fieldType: 'text', placeholder: 'Contoh: Karyawan Swasta', required: true },
      { key: 'address', label: 'Alamat lengkap', fieldType: 'multiline', placeholder: 'Jalan, nomor rumah, blok', required: true },
      { key: 'purpose', label: 'Keperluan surat', fieldType: 'multiline', placeholder: 'Contoh: Pengurusan perpanjangan KTP / SKCK', required: true },
    ],
  },
  {
    id: 2,
    code: 'suratDomisili',
    name: 'Surat Keterangan Domisili',
    description: 'Keterangan tempat tinggal warga tetap maupun pendatang sementara',
    documentTitle: 'SURAT KETERANGAN DOMISILI',
    introText:
      'Yang bertanda tangan di bawah ini, Ketua RT {{rtNumber}} / RW {{rwNumber}} Kelurahan/Desa {{villageName}}, Kecamatan {{districtName}}, {{cityName}}, menerangkan dengan sebenarnya bahwa:',
    closingText:
      'Orang tersebut di atas adalah benar warga yang berdomisili di wilayah kami. Demikian surat keterangan domisili ini dibuat agar dapat dipergunakan sebagaimana mestinya.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'fullName', label: 'Nama lengkap', fieldType: 'text', placeholder: 'Sesuai KTP/identitas', required: true },
      { key: 'nik', label: 'NIK', fieldType: 'number', placeholder: '16 digit NIK', required: true },
      { key: 'birthPlaceDate', label: 'Tempat, tanggal lahir', fieldType: 'text', placeholder: 'Contoh: Surabaya, 20 Agustus 1995', required: true },
      { key: 'gender', label: 'Jenis kelamin', fieldType: 'select', placeholder: 'Pilih jenis kelamin', required: true, options: ['Laki-laki', 'Perempuan'] },
      { key: 'domicileStatus', label: 'Status tempat tinggal', fieldType: 'select', placeholder: 'Pilih status', required: true, options: ['Warga Tetap', 'Pendatang / Kontrak'] },
      { key: 'address', label: 'Alamat domisili saat ini', fieldType: 'multiline', placeholder: 'Jalan, nomor rumah, blok', required: true },
      { key: 'purpose', label: 'Keperluan', fieldType: 'multiline', placeholder: 'Contoh: Persyaratan administrasi pekerjaan / sekolah', required: true },
    ],
  },
  {
    id: 3,
    code: 'suratUsaha',
    name: 'Surat Keterangan Usaha',
    description: 'Keterangan kepemilikan usaha UMKM warga untuk bank atau perizinan',
    documentTitle: 'SURAT KETERANGAN USAHA',
    introText:
      'Yang bertanda tangan di bawah ini, Ketua RT {{rtNumber}} / RW {{rwNumber}} Kelurahan/Desa {{villageName}}, Kecamatan {{districtName}}, {{cityName}}, menerangkan bahwa warga tersebut di bawah ini benar memiliki dan menjalankan usaha:',
    closingText:
      'Demikian surat keterangan usaha ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'fullName', label: 'Nama pemilik usaha', fieldType: 'text', placeholder: 'Sesuai KTP', required: true },
      { key: 'nik', label: 'NIK', fieldType: 'number', placeholder: '16 digit NIK', required: true },
      { key: 'businessName', label: 'Nama usaha', fieldType: 'text', placeholder: 'Contoh: Warung Sembako Berkah', required: true },
      { key: 'businessType', label: 'Bidang usaha', fieldType: 'text', placeholder: 'Contoh: Perdagangan / Kuliner / Jasa', required: true },
      { key: 'businessAddress', label: 'Alamat tempat usaha', fieldType: 'multiline', placeholder: 'Lokasi usaha di lingkungan RT/RW', required: true },
      { key: 'purpose', label: 'Keperluan', fieldType: 'multiline', placeholder: 'Contoh: Pengajuan KUR / NIB / Administrasi Bank', required: true },
    ],
  },
  {
    id: 4,
    code: 'suratSktm',
    name: 'Surat Keterangan Tidak Mampu',
    description: 'Pengantar keringanan biaya pendidikan, kesehatan, atau bantuan sosial',
    documentTitle: 'SURAT KETERANGAN TIDAK MAMPU',
    introText:
      'Yang bertanda tangan di bawah ini, Ketua RT {{rtNumber}} / RW {{rwNumber}} Kelurahan/Desa {{villageName}}, Kecamatan {{districtName}}, {{cityName}}, menerangkan dengan sebenarnya bahwa warga tersebut di bawah ini tergolong keluarga kurang mampu:',
    closingText:
      'Demikian surat keterangan ini dibuat dengan sebenarnya sebagai bahan pertimbangan instansi terkait.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'fullName', label: 'Nama lengkap', fieldType: 'text', placeholder: 'Sesuai KTP/KK', required: true },
      { key: 'nik', label: 'NIK', fieldType: 'number', placeholder: '16 digit NIK', required: true },
      { key: 'birthPlaceDate', label: 'Tempat, tanggal lahir', fieldType: 'text', placeholder: 'Contoh: Malang, 10 Maret 1985', required: true },
      { key: 'occupation', label: 'Pekerjaan', fieldType: 'text', placeholder: 'Contoh: Buruh Harian Lepas', required: true },
      { key: 'address', label: 'Alamat lengkap', fieldType: 'multiline', placeholder: 'Jalan, nomor rumah, blok', required: true },
      { key: 'purpose', label: 'Keperluan bantuan', fieldType: 'multiline', placeholder: 'Contoh: Pengajuan KIP Kuliah / BPJS PBI / Bantuan Sosial', required: true },
    ],
  },
  {
    id: 5,
    code: 'undanganRt',
    name: 'Surat Undangan Warga',
    description: 'Undangan rapat rutin warga, kerja bakti, atau kegiatan lingkungan RT/RW',
    documentTitle: 'UNDANGAN',
    introText:
      'Dalam rangka menjalin silaturahmi serta koordinasi warga RT {{rtNumber}} / RW {{rwNumber}}, kami mengharapkan kehadiran Bapak/Ibu/Saudara pada:',
    closingText:
      'Demikian undangan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu/Saudara, kami ucapkan terima kasih.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'eventDay', label: 'Hari acara', fieldType: 'text', placeholder: 'Contoh: Minggu', required: true },
      { key: 'eventDate', label: 'Tanggal acara', fieldType: 'text', placeholder: 'Contoh: 12 Desember 2026', required: true },
      { key: 'startTime', label: 'Jam mulai', fieldType: 'text', placeholder: 'Contoh: 19.00', required: true },
      { key: 'endTime', label: 'Jam selesai', fieldType: 'text', placeholder: 'Contoh: Selesai', required: true },
      { key: 'location', label: 'Tempat', fieldType: 'multiline', placeholder: 'Contoh: Balai RT / Rumah Ketua RT', required: true },
      { key: 'agenda', label: 'Acara', fieldType: 'multiline', placeholder: 'Contoh: Musyawarah Warga & Kerja Bakti', required: true },
    ],
  },
  {
    id: 6,
    code: 'suratEdaran',
    name: 'Surat Edaran / Pengumuman',
    description: 'Pemberitahuan resmi iuran warga, jadwal ronda, atau kerja bakti',
    documentTitle: 'SURAT EDARAN',
    introText:
      'Sehubungan dengan kegiatan dan ketertiban lingkungan RT {{rtNumber}} / RW {{rwNumber}} Kelurahan/Desa {{villageName}}, bersama ini kami sampaikan hal-hal sebagai berikut:',
    closingText:
      'Demikian pemberitahuan ini kami sampaikan untuk menjadi perhatian bersama. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'subject', label: 'Perihal pengumuman', fieldType: 'text', placeholder: 'Contoh: Jadwal Kerja Bakti Lingkungan', required: true },
      { key: 'announcementBody', label: 'Isi pemberitahuan', fieldType: 'multiline', placeholder: 'Tuliskan detail informasi atau imbauan kepada warga', required: true },
      { key: 'effectiveDate', label: 'Waktu pelaksanaan (opsional)', fieldType: 'text', placeholder: 'Contoh: Minggu, 13 Desember 2026 pukul 07.00 WIB', required: false },
    ],
  },
  {
    id: 7,
    code: 'suratKematian',
    name: 'Surat Keterangan Kematian',
    description: 'Laporan awal lingkungan atas wafatnya warga sebelum ke kelurahan',
    documentTitle: 'SURAT KETERANGAN KEMATIAN',
    introText:
      'Yang bertanda tangan di bawah ini, Ketua RT {{rtNumber}} / RW {{rwNumber}} Kelurahan/Desa {{villageName}}, Kecamatan {{districtName}}, {{cityName}}, menerangkan dengan sebenarnya bahwa:',
    closingText:
      'Orang tersebut di atas benar telah meninggal dunia. Demikian surat keterangan kematian ini dibuat agar dapat dipergunakan untuk pengurusan administrasi ke kelurahan dan instansi terkait.',
    fields: [
      { key: 'letterDate', label: 'Tanggal surat', fieldType: 'text', placeholder: 'Contoh: 4 Desember 2026', required: true },
      { key: 'fullName', label: 'Nama almarhum / almarhumah', fieldType: 'text', placeholder: 'Sesuai KTP', required: true },
      { key: 'nik', label: 'NIK', fieldType: 'number', placeholder: '16 digit NIK', required: true },
      { key: 'gender', label: 'Jenis kelamin', fieldType: 'select', placeholder: 'Pilih jenis kelamin', required: true, options: ['Laki-laki', 'Perempuan'] },
      { key: 'age', label: 'Usia', fieldType: 'text', placeholder: 'Contoh: 68 Tahun', required: true },
      { key: 'deathDateTime', label: 'Hari, tanggal & jam wafat', fieldType: 'text', placeholder: 'Contoh: Kamis, 3 Desember 2026 pukul 14.30 WIB', required: true },
      { key: 'deathPlace', label: 'Tempat meninggal', fieldType: 'text', placeholder: 'Contoh: RSUD Saiful Anwar / Rumah Duka', required: true },
      { key: 'deathCause', label: 'Penyebab kematian', fieldType: 'text', placeholder: 'Contoh: Sakit / Usia Lanjut', required: true },
      { key: 'address', label: 'Alamat terakhir', fieldType: 'multiline', placeholder: 'Alamat tempat tinggal di RT/RW', required: true },
    ],
  },
];
