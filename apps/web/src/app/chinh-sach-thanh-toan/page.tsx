import type { Metadata } from 'next';
import { formatVnd } from '@xiu/core';
import { LegalPage } from '@/components/Site';
import { COMPANY } from '@/lib/company';

export const metadata: Metadata = { title: 'Thanh toán và hoàn tiền · Xiu' };

export default function PaymentPolicyPage() {
  return (
    <LegalPage
      title="Thanh toán và hoàn tiền"
      updated="07/12/2026"
      intro={<>Mọi giá trên Xiu là giá bán lẻ bằng đồng Việt Nam và được hiện rõ trước khi bạn trả tiền. Người bán là {COMPANY.legalName}, mã số thuế {COMPANY.taxCode}.</>}
    >
      <h2>1. Những gì có thể mua</h2>
      <table>
        <thead><tr><th>Sản phẩm</th><th>Giá</th><th>Thời hạn</th></tr></thead>
        <tbody>
          <tr><td>Xiu Pro theo tháng</td><td>{formatVnd(249000)}</td><td>30 ngày</td></tr>
          <tr><td>Xiu Pro theo năm</td><td>{formatVnd(2490000)}</td><td>365 ngày</td></tr>
          <tr><td>Lớp học của người dạy</td><td>Theo giá người dạy đặt</td><td>Ghi trên trang lớp</td></tr>
          <tr><td>Vật phẩm trang trí, quà tặng</td><td>Ghi trên từng vật phẩm</td><td>Ghi trên từng vật phẩm</td></tr>
        </tbody>
      </table>

      <h2>2. Cách thanh toán</h2>
      <ul>
        <li><b>Trên web getxiu.com:</b> chuyển khoản qua mã QR ngân hàng, ví điện tử hoặc thẻ, qua cổng thanh toán payOS. Xiu không nhìn thấy và không lưu thông tin thẻ hay tài khoản ngân hàng của bạn.</li>
        <li><b>Trong ứng dụng iPhone:</b> qua App Store, theo điều khoản của Apple.</li>
        <li><b>Trong ứng dụng Android:</b> qua Google Play, theo điều khoản của Google.</li>
      </ul>
      <p>Thanh toán xong, quyền lợi được kích hoạt ngay trên tài khoản của bạn và dùng được trên mọi thiết bị đăng nhập cùng tài khoản.</p>

      <h2>3. Gia hạn</h2>
      <ul>
        <li><b>Mua trên web:</b> trả trước, không tự gia hạn và không tự trừ tiền. Mua thêm khi còn hạn thì thời gian được cộng nối tiếp.</li>
        <li><b>Mua trong ứng dụng:</b> tự gia hạn theo kỳ cho đến khi bạn huỷ trong phần cài đặt gói đăng ký của App Store hoặc Google Play. Huỷ thì Pro vẫn dùng được đến hết kỳ đã trả.</li>
      </ul>

      <h2>4. Hoàn tiền</h2>
      <ul>
        <li><b>Trừ tiền mà không kích hoạt được, hoặc bị trừ hai lần:</b> chúng tôi kích hoạt cho bạn hoặc hoàn lại toàn bộ khoản bị trừ sai.</li>
        <li><b>Xiu Pro mua trên web:</b> bạn có thể yêu cầu hoàn toàn bộ tiền trong 7 ngày kể từ ngày thanh toán, một lần cho mỗi tài khoản. Sau khi hoàn, gói Pro đó kết thúc.</li>
        <li><b>Lớp học:</b> yêu cầu hoàn tiền trong 7 ngày kể từ ngày mua; Xiu xem xét cùng người dạy và trả lời bạn trong 7 ngày làm việc.</li>
        <li><b>Vật phẩm trang trí và quà tặng:</b> dùng được ngay khi mua nên không hoàn tiền, trừ trường hợp trừ tiền sai.</li>
        <li><b>Mua trong ứng dụng:</b> việc hoàn tiền do Apple hoặc Google quyết định theo chính sách của họ. Bạn yêu cầu tại reportaproblem.apple.com hoặc trong Google Play.</li>
      </ul>
      <p>Tiền hoàn được trả về đúng phương thức hoặc tài khoản bạn đã dùng để thanh toán, trong vòng 7 ngày làm việc sau khi yêu cầu được chấp nhận. Thời gian tiền về tài khoản còn tuỳ ngân hàng hoặc ví.</p>

      <h2>5. Cách yêu cầu hoàn tiền hoặc báo lỗi thanh toán</h2>
      <p>Gửi email tới <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> từ email của tài khoản, kèm mã đơn hàng hoặc ảnh chụp giao dịch và lý do. Chúng tôi xác nhận đã nhận yêu cầu và báo kết quả qua email.</p>

      <h2>6. Hoá đơn</h2>
      <p>Nếu cần hoá đơn điện tử, gửi email kèm mã đơn hàng, tên, mã số thuế và địa chỉ nhận hoá đơn.</p>
    </LegalPage>
  );
}
