import type { Metadata } from 'next';
import { LegalPage } from '@/components/Site';
import { COMPANY } from '@/lib/company';

export const metadata: Metadata = { title: 'Quy định cộng đồng · Xiu' };

export default function RulesPage() {
  return (
    <LegalPage title="Quy định cộng đồng" updated="07/12/2026" intro="Xiu là nơi mọi người cùng học. Các quy định này giữ cho câu nhớ, bài viết và lớp học hữu ích và an toàn cho tất cả.">
      <ol>
        <li>Câu nhớ, ảnh và link phải giúp học tiếng Trung. Không quảng cáo, không spam link bán khoá học ngoài Xiu.</li>
        <li>Không nội dung tục tĩu, xúc phạm, phân biệt, bạo lực hay khiêu dâm. Không đăng thông tin cá nhân của người khác.</li>
        <li>Không đăng lại sách, video hay bài của người khác khi chưa được phép. Lớp có phí phải là nội dung của chính người dạy.</li>
        <li>Lượt thích chỉ tính điểm khi đến từ tài khoản đã học thật (trên 3 ngày và có ôn tập). Gian lận lượt thích sẽ bị xoá điểm.</li>
        <li>Mỗi bài và bình luận đều có nút Báo cáo. Bài bị báo cáo được ẩn trong lúc kiểm tra.</li>
        <li>Câu nhớ mặc định luôn được Xiu duyệt trước khi hiện trên bài học của mọi người.</li>
      </ol>
      <p>Vi phạm nhiều lần có thể bị tạm khoá tài khoản. Thấy nội dung vi phạm, bấm Báo cáo hoặc gửi email tới <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.</p>
    </LegalPage>
  );
}
