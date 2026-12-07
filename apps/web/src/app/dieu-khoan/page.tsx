import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/Site';
import { COMPANY } from '@/lib/company';

export const metadata: Metadata = { title: 'Điều khoản sử dụng · Xiu' };

export default function TermsPage() {
  return (
    <LegalPage
      title="Điều khoản sử dụng"
      updated="07/12/2026"
      intro={<>Xiu là ứng dụng học tiếng Trung do <b>{COMPANY.legalName}</b> (mã số thuế {COMPANY.taxCode}) cung cấp tại {COMPANY.site} và trên ứng dụng điện thoại. Khi tạo tài khoản hoặc dùng Xiu, bạn đồng ý với các điều khoản dưới đây.</>}
    >
      <h2>1. Dịch vụ</h2>
      <p>Xiu giúp bạn học chữ Hán và tiếng Trung từ HSK 1 đến HSK 9: bài học chữ, ôn tập theo lịch, thẻ Lướt, câu nhớ do Xiu và người dùng viết, đọc và nghe, thi thử, bảng xếp hạng, chuỗi ngày học và lớp học do người dạy mở. Một số phần miễn phí, một số phần cần Xiu Pro hoặc mua riêng.</p>

      <h2>2. Tài khoản</h2>
      <ul>
        <li>Bạn đăng nhập bằng email. Bạn chịu trách nhiệm giữ an toàn hộp thư và thiết bị của mình.</li>
        <li>Bạn từ đủ 16 tuổi, hoặc có sự đồng ý của cha mẹ hay người giám hộ.</li>
        <li>Mỗi người dùng một tài khoản. Không bán, cho thuê hay chuyển nhượng tài khoản.</li>
        <li>Bạn có thể yêu cầu xoá tài khoản bất cứ lúc nào bằng cách gửi email tới {COMPANY.email}.</li>
      </ul>

      <h2>3. Xiu Pro và thanh toán</h2>
      <p>Giá, quyền lợi và cách thanh toán được ghi rõ trước khi bạn trả tiền. Trên web, Xiu Pro là gói trả trước 30 hoặc 365 ngày và không tự gia hạn. Mua trong ứng dụng iPhone hoặc Android thì gia hạn và huỷ theo quy định của App Store hoặc Google Play. Chi tiết xem tại <Link href="/chinh-sach-thanh-toan">Thanh toán và hoàn tiền</Link>.</p>

      <h2>4. Nội dung bạn đăng</h2>
      <ul>
        <li>Câu nhớ, bài viết, ảnh, bình luận và lớp học bạn đăng vẫn là của bạn.</li>
        <li>Khi đăng lên Xiu, bạn cho phép Xiu lưu trữ, hiển thị và chia sẻ nội dung đó trong Xiu và khi bạn chia sẻ ra ngoài, không độc quyền và không tính phí, trong thời gian nội dung còn trên Xiu.</li>
        <li>Bạn chỉ đăng nội dung mình có quyền đăng. Nội dung phải theo <Link href="/quy-dinh">Quy định cộng đồng</Link>.</li>
        <li>Xiu có thể ẩn hoặc gỡ nội dung vi phạm, và tạm khoá tài khoản vi phạm nhiều lần.</li>
      </ul>

      <h2>5. Lớp học của người dạy</h2>
      <p>Người dạy tự soạn và chịu trách nhiệm về lớp học của mình. Xiu thu tiền thay người dạy, giữ lại phần phí đã công bố khi mở lớp và trả phần còn lại cho người dạy. Lớp có phí phải là nội dung của chính người dạy.</p>

      <h2>6. Những việc không được làm</h2>
      <ul>
        <li>Can thiệp, dò lỗi hoặc làm quá tải hệ thống; dùng công cụ tự động để thu thập dữ liệu.</li>
        <li>Gian lận điểm, lượt thích, chuỗi ngày học hay bảng xếp hạng.</li>
        <li>Sao chép, bán lại hoặc phát tán nội dung bài học của Xiu khi chưa được phép.</li>
        <li>Dùng Xiu để quảng cáo, lừa đảo hoặc làm việc trái pháp luật Việt Nam.</li>
      </ul>

      <h2>7. Quyền sở hữu</h2>
      <p>Tên Xiu, giao diện, bài học, câu nhớ mặc định, âm thanh và hình ảnh do Xiu làm thuộc về {COMPANY.legalName}. HSK là kỳ thi năng lực Hán ngữ của Trung Quốc và thuộc về đơn vị tổ chức kỳ thi; Xiu không liên kết với đơn vị này và không cam kết kết quả thi.</p>

      <h2>8. Giới hạn trách nhiệm</h2>
      <p>Xiu cố gắng để nội dung chính xác và dịch vụ chạy ổn định, nhưng không bảo đảm dịch vụ luôn không gián đoạn hay không có lỗi. Trong phạm vi pháp luật cho phép, trách nhiệm của Xiu với bạn không vượt quá số tiền bạn đã trả cho Xiu trong 12 tháng gần nhất. Điều này không làm mất các quyền của bạn theo pháp luật về bảo vệ quyền lợi người tiêu dùng.</p>

      <h2>9. Thay đổi điều khoản</h2>
      <p>Khi điều khoản thay đổi, ngày cập nhật ở đầu trang sẽ đổi và những thay đổi quan trọng được báo trong ứng dụng hoặc qua email trước khi áp dụng. Tiếp tục dùng Xiu sau đó nghĩa là bạn đồng ý với điều khoản mới.</p>

      <h2>10. Luật áp dụng và giải quyết tranh chấp</h2>
      <p>Điều khoản này theo pháp luật Việt Nam. Khi có tranh chấp, hai bên thương lượng trước, bắt đầu bằng email tới {COMPANY.email}. Nếu không thương lượng được, tranh chấp được giải quyết tại toà án có thẩm quyền tại Thành phố Hồ Chí Minh.</p>

      <h2>11. Liên hệ</h2>
      <p>{COMPANY.legalName}<br />{COMPANY.address}<br />Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
    </LegalPage>
  );
}
