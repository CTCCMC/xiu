import Link from 'next/link';

export default function RulesPage() {
  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '40px 20px', lineHeight: 1.7 }}>
      <Link href="/">← Xiu</Link>
      <h1>Quy định cộng đồng</h1>
      <ol>
        <li>Câu nhớ, ảnh và link phải giúp học tiếng Trung. Không quảng cáo, không spam link bán khoá học ngoài Xiu.</li>
        <li>Không nội dung tục tĩu, xúc phạm, phân biệt, bạo lực hay khiêu dâm. Không đăng thông tin cá nhân của người khác.</li>
        <li>Không đăng lại sách, video hay bài của người khác khi chưa được phép. Lớp có phí phải là nội dung của chính người dạy.</li>
        <li>Lượt thích chỉ tính điểm khi đến từ tài khoản đã học thật (trên 3 ngày và có ôn tập). Gian lận lượt thích sẽ bị xoá điểm.</li>
        <li>Mỗi bài và bình luận đều có nút Báo cáo. Bài bị báo cáo được ẩn trong lúc kiểm tra.</li>
        <li>Câu nhớ mặc định luôn được Xiu duyệt trước khi hiện trên bài học của mọi người.</li>
      </ol>
    </div>
  );
}
