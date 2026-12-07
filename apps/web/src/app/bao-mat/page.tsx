import type { Metadata } from 'next';
import { LegalPage } from '@/components/Site';
import { COMPANY } from '@/lib/company';

export const metadata: Metadata = { title: 'Chính sách bảo mật · Xiu' };

/** Every outside service that receives a user's data, and what for. Keep in step with the code. */
const PROCESSORS = [
  ['Supabase', 'Lưu tài khoản, tiến độ học, bài đăng, ảnh và bản ghi âm'],
  ['Vercel', 'Chạy trang web getxiu.com'],
  ['payOS', 'Nhận thanh toán trên web (QR ngân hàng, ví, thẻ)'],
  ['Apple App Store, Google Play, RevenueCat', 'Nhận và quản lý thanh toán trong ứng dụng'],
  ['Google AdMob', 'Hiện quảng cáo trong ứng dụng cho tài khoản miễn phí'],
  ['Expo', 'Gửi thông báo nhắc học đến điện thoại'],
  ['Anthropic', 'Kiểm duyệt nội dung đăng lên và các tính năng gợi ý bằng AI'],
  ['OpenAI', 'Chuyển giọng nói thành chữ trong bản ghi âm và video bạn đăng'],
] as const;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Chính sách bảo mật"
      updated="07/12/2026"
      intro={<>{COMPANY.legalName} (&quot;Xiu&quot;, &quot;chúng tôi&quot;) là bên kiểm soát và xử lý dữ liệu cá nhân của bạn khi bạn dùng Xiu. Chính sách này nói rõ chúng tôi thu thập gì, dùng để làm gì, chia sẻ với ai và bạn có quyền gì, theo pháp luật Việt Nam về bảo vệ dữ liệu cá nhân.</>}
    >
      <h2>1. Dữ liệu chúng tôi thu thập</h2>
      <ul>
        <li><b>Tài khoản:</b> email, tên hiển thị và các lựa chọn của bạn.</li>
        <li><b>Việc học:</b> chữ đã học, kết quả ôn tập, chuỗi ngày học, điểm, cấp HSK, bài thi thử.</li>
        <li><b>Nội dung bạn đăng:</b> câu nhớ, bài viết, ảnh, liên kết, bình luận, lượt thích và lớp học bạn mở.</li>
        <li><b>Giọng nói:</b> bản ghi âm khi bạn dùng tính năng chấm phát âm, và âm thanh trong video bạn đăng. Chỉ ghi khi bạn bấm ghi âm.</li>
        <li><b>Thanh toán:</b> gói đã mua, số tiền, thời điểm và mã đơn hàng. Chúng tôi không lưu số thẻ hay tài khoản ngân hàng; việc đó do cổng thanh toán xử lý.</li>
        <li><b>Thiết bị:</b> mã nhận thông báo đẩy, loại thiết bị và, trong ứng dụng có quảng cáo, mã quảng cáo của thiết bị.</li>
        <li><b>Mời bạn bè:</b> mã mời bạn dùng và người đã mời bạn.</li>
      </ul>

      <h2>2. Chúng tôi dùng dữ liệu để làm gì</h2>
      <ul>
        <li>Cung cấp bài học, xếp lịch ôn tập và lưu tiến độ trên mọi thiết bị của bạn.</li>
        <li>Hiện bảng xếp hạng, chuỗi ngày học và nội dung cộng đồng.</li>
        <li>Chấm phát âm và thanh điệu khi bạn yêu cầu.</li>
        <li>Xử lý thanh toán, kích hoạt Xiu Pro, trả tiền cho người dạy.</li>
        <li>Kiểm duyệt nội dung để giữ cộng đồng an toàn.</li>
        <li>Gửi nhắc học và thông báo bạn đã bật; bạn có thể tắt bất cứ lúc nào.</li>
        <li>Tìm lỗi, chống gian lận và cải thiện Xiu.</li>
      </ul>
      <p>Chúng tôi không bán dữ liệu cá nhân của bạn.</p>

      <h2>3. Ai nhìn thấy gì</h2>
      <ul>
        <li>Tên hiển thị, điểm, chuỗi ngày học, cấp HSK và nội dung bạn đăng công khai thì người dùng khác nhìn thấy.</li>
        <li>Email, bản ghi âm, lịch sử thanh toán và tiến độ chi tiết thì chỉ bạn và đội ngũ vận hành Xiu nhìn thấy, khi cần để hỗ trợ bạn.</li>
      </ul>

      <h2>4. Bên xử lý dữ liệu thay chúng tôi</h2>
      <p>Chúng tôi dùng các dịch vụ dưới đây và chỉ gửi cho họ phần dữ liệu cần cho việc của họ. Máy chủ của một số dịch vụ đặt ngoài Việt Nam, nên dữ liệu của bạn có thể được chuyển ra nước ngoài để xử lý.</p>
      <table>
        <thead><tr><th>Dịch vụ</th><th>Dùng để</th></tr></thead>
        <tbody>{PROCESSORS.map(([n, w]) => <tr key={n}><td>{n}</td><td>{w}</td></tr>)}</tbody>
      </table>
      <p>Chúng tôi chỉ cung cấp dữ liệu cho cơ quan nhà nước khi pháp luật yêu cầu.</p>

      <h2>5. Lưu trữ và bảo vệ</h2>
      <p>Dữ liệu được mã hoá khi truyền đi, được phân quyền truy cập theo từng tài khoản, và chỉ người cần cho công việc mới xem được. Chúng tôi giữ dữ liệu trong thời gian bạn còn dùng Xiu. Khi tài khoản bị xoá, dữ liệu cá nhân được xoá hoặc làm cho không còn nhận ra bạn, trừ hồ sơ thanh toán phải giữ theo pháp luật về kế toán và thuế.</p>

      <h2>6. Quyền của bạn</h2>
      <ul>
        <li>Biết, xem và nhận bản sao dữ liệu của mình.</li>
        <li>Sửa dữ liệu sai; phần lớn sửa được ngay trong mục Tôi.</li>
        <li>Rút lại sự đồng ý, yêu cầu hạn chế xử lý hoặc phản đối việc xử lý.</li>
        <li>Yêu cầu xoá tài khoản và dữ liệu.</li>
        <li>Khiếu nại với chúng tôi hoặc với cơ quan có thẩm quyền.</li>
      </ul>
      <p>Để thực hiện các quyền này, gửi email tới <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> từ địa chỉ email của tài khoản. Chúng tôi trả lời trong thời hạn pháp luật quy định.</p>

      <h2>7. Trẻ em</h2>
      <p>Xiu dành cho người từ 16 tuổi. Người dưới 16 tuổi chỉ dùng Xiu khi có sự đồng ý của cha mẹ hoặc người giám hộ. Nếu biết đã thu thập dữ liệu của trẻ em mà không có sự đồng ý đó, chúng tôi sẽ xoá.</p>

      <h2>8. Thay đổi chính sách</h2>
      <p>Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ đổi, và thay đổi quan trọng được báo trong ứng dụng hoặc qua email.</p>

      <h2>9. Liên hệ</h2>
      <p>{COMPANY.legalName}<br />Mã số thuế: {COMPANY.taxCode}<br />{COMPANY.address}<br />Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
    </LegalPage>
  );
}
