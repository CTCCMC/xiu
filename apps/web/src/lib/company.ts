/**
 * The company that sells Xiu, as it is registered. One place, read by the landing page footer
 * and every policy page, so a change (a hotline, a new address) is made once.
 */
export const COMPANY = {
  legalName: 'CÔNG TY TNHH CÔNG NGHỆ INTELLIGENT MOTION',
  englishName: 'Intelligent Motion Technology Co., Ltd',
  taxCode: '0319402271',
  /** Ngày hoạt động trên đăng ký doanh nghiệp. */
  registeredOn: '06/02/2026',
  address: '27C Quốc Hương, Phường An Khánh, Thành phố Hồ Chí Minh, Việt Nam',
  representative: 'Phan Quốc Cường',
  email: 'hello@getxiu.com',
  /** Not set yet. A line with no number is left out, never shown empty. */
  phone: '' as string,
  site: 'getxiu.com',
} as const;

/** The policy pages, in the order the footer lists them. */
export const POLICIES = [
  { href: '/dieu-khoan', label: 'Điều khoản sử dụng' },
  { href: '/bao-mat', label: 'Chính sách bảo mật' },
  { href: '/chinh-sach-thanh-toan', label: 'Thanh toán và hoàn tiền' },
  { href: '/quy-dinh', label: 'Quy định cộng đồng' },
  { href: '/lien-he', label: 'Liên hệ' },
] as const;
