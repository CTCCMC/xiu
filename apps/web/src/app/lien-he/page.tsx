import type { Metadata } from 'next';
import { LegalPage } from '@/components/Site';
import { COMPANY } from '@/lib/company';

export const metadata: Metadata = { title: 'Liên hệ · Xiu' };

export default function ContactPage() {
  return (
    <LegalPage title="Liên hệ" updated="07/12/2026">
      <p>Cần hỗ trợ về tài khoản, bài học, thanh toán, hoàn tiền hay muốn mở lớp trên Xiu? Gửi email cho chúng tôi, kèm email tài khoản và mã đơn hàng nếu có.</p>
      <p style={{ fontSize: 20 }}><b>Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></b></p>
      {COMPANY.phone && <p style={{ fontSize: 20 }}><b>Điện thoại: <a href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}>{COMPANY.phone}</a></b></p>}

      <h2>Đơn vị chủ quản</h2>
      <table>
        <tbody>
          <tr><th>Tên công ty</th><td>{COMPANY.legalName}</td></tr>
          <tr><th>Tên tiếng Anh</th><td>{COMPANY.englishName}</td></tr>
          <tr><th>Mã số thuế</th><td>{COMPANY.taxCode}</td></tr>
          <tr><th>Ngày hoạt động</th><td>{COMPANY.registeredOn}</td></tr>
          <tr><th>Địa chỉ</th><td>{COMPANY.address}</td></tr>
          <tr><th>Người đại diện</th><td>{COMPANY.representative}</td></tr>
        </tbody>
      </table>
    </LegalPage>
  );
}
