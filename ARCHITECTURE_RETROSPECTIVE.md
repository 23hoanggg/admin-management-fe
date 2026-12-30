# Architecture Retrospective & First-Principles Design — `admin-fe`

- **Ngày lập:** 2026-12-28
- **Phạm vi đối chiếu:**
  - **Ban đầu (Initial Baseline):** Commit `4db3438` (trước đợt review & refactor)
  - **Hiện tại (Refactored):** Commit `9e88397` (sau 10 commits, 89 files thay đổi, hoàn thành 25/25 mục trong [REVIEW_REPORT.md](./REVIEW_REPORT.md))
  - **Thiết kế từ đầu (First-Principles Design):** Kiến trúc đề xuất cho đúng bài toán mà không bị ràng buộc vào base code hay cấu trúc cũ
- **Bối cảnh bài toán:** Ứng dụng quản trị nội bộ cho hệ thống AI/CV (quản lý Users & Impersonation, Jobs & Shelf Polygon Editor, PDF Conversion & Bounding-Box Annotation, Products), làm việc với Backend NestJS + Better Auth.

---

## Phần 1: Tổng kết các vấn đề đã giải quyết (Lý do & Tác động)

Thay vì liệt kê rời rạc 25 mục nhỏ, toàn bộ các vấn đề đã xử lý được gom thành **6 nhóm kỹ thuật cốt lõi** để thấy rõ nguyên nhân gốc và giá trị thực tế của từng đợt sửa.

### 1.1. Bảo mật & Kiểm soát truy cập (Security & Auth Boundary)

| Vấn đề ban đầu | Lý do phải giải quyết | Tác động thực tế nếu không xử lý |
| :--- | :--- | :--- |
| Route Handler `app/api/images/[imageName]/route.ts` nối thẳng `imageName` vào `public/images/`, không xác thực, chạy `sharp().avif()` mỗi request và trả `Cache-Control: public`. Ảnh gốc nằm trong `public/images/`. | Input động từ URL là dữ liệu không đáng tin cậy; thư mục `public/` luôn bị Next.js serve công khai bỏ qua route handler; nén AVIF trực tiếp theo request tốn CPU rất lớn. | Lỗ hổng **Path Traversal** (đọc file ảnh ngoài phạm vi cho phép), lộ ảnh nội bộ không cần đăng nhập (**Authentication Bypass**), và nguy cơ CPU DoS. |
| File `.env` bị ngoại lệ `!.env` trong `.gitignore` và nằm trong lịch sử Git. | Biến môi trường gắn với từng máy/môi trường triển khai và dễ chứa thông tin nhạy cảm khi dự án mở rộng. | Xung đột cấu hình giữa các lập trình viên và rủi ro rò rỉ secret lên repository. |
| Toàn bộ `/dashboard/*` không có route protection (`proxy.ts` hoặc DAL trên server); `QueryClient` không xử lý tập trung lỗi `401 Unauthorized`. | Bảo vệ tuyến quản trị chỉ bằng ẩn/hiện nút phía client không ngăn truy cập trực tiếp qua URL và không phản ứng khi phiên hết hạn giữa chừng. | Người chưa đăng nhập vẫn mở được UI trang con và bắn hàng loạt request `401`; khi hết phiên, TanStack Query mặc định retry thừa 3 lần rồi dừng ở màn hình lỗi rời rạc. |
| Không dọn cache TanStack Query khi đổi tài khoản (`LoginForm`, `RegisterForm`) hoặc khi `impersonate` / `stopImpersonate`. | Bộ nhớ cache trong trình duyệt sống xuyên suốt quá trình chuyển route client-side nếu không chủ động xóa. | **Cache Leakage**: Dữ liệu của tài khoản trước (ví dụ danh sách `["users"]` của Admin) vẫn tồn đọng trong cache sau khi chuyển sang tài khoản user thường. |

### 1.2. Kiến trúc Next.js App Router & Ranh giới Module

| Vấn đề ban đầu | Lý do phải giải quyết | Tác động thực tế nếu không xử lý |
| :--- | :--- | :--- |
| `DashboardLayout` là Client Component dùng `pathname === "/dashboard"` để rẽ nhánh render 3 Parallel Slots, trong khi `@modal/(..)login` đổi URL thành `/login` và không có route đóng modal khi soft-navigate. | Intercepting Route thay đổi `pathname` nhưng giữ nguyên layout cha; Parallel Routes giữ active state cũ khi **Soft Navigation** nếu không có route khớp trả `null`. | Mở modal đăng nhập/đăng ký từ `/dashboard` làm **biến mất toàn bộ nền dashboard thành màn hình trắng**; điều hướng bằng `<Link>` không tự đóng modal. |
| 4 Parallel Slots (`@sidebar`, `@activity`, `@admin`, `@user`) đặt ở layout chung `/dashboard/*` thay vì chỉ ở trang tổng quan. | Các slot chỉ phục vụ trang index `/dashboard` bị ép đi cùng mọi route con (`/jobs`, `/pdf`, `/products`). | Sinh hàng loạt file `default.tsx` thừa và buộc phải duy trì client wrapper (`DashboardShell`) để ẩn/hiện thủ công. |
| Pha trộn 3 kiểu tổ chức (`features/`, `app/components/`, `app/lib/`, colocate không có `_`) tạo **Bidirectional Coupling** giữa `app/lib/api/{jobs,pdf}.ts` và `features/{shelves,pdf}/`. | Tầng feature bên ngoài import ngược vào thư mục routing `app/` và ngược lại, bỏ qua **Barrel File** `index.ts`. | Phá vỡ ranh giới đóng gói module, khó tái sử dụng hoặc di chuyển feature mà không kéo theo dây chuyền lỗi import. |
| Thiếu toàn bộ `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`. | Không có **Error Boundary** chuẩn của Next.js App Router để cô lập lỗi render runtime. | Mọi lỗi render không bắt được đều làm trắng toàn ứng dụng mà không có nút thử lại (`retry()`). |

### 1.3. Toàn vẹn dữ liệu & Quản lý State (Data Integrity)

| Vấn đề ban đầu | Lý do phải giải quyết | Tác động thực tế nếu không xử lý |
| :--- | :--- | :--- |
| `useShelfEditor` sao chép `initialItems` từ React Query vào `useState` 1 lần lúc mount; `<ShelfEditor>` thiếu `key={id}`. | Tồn tại 2 nguồn chân lý (Query cache và local state) khiến local state không tự đồng bộ khi cache refetch hoặc đổi `jobId`. | **Stale State**: Hiển thị dữ liệu kệ cũ sau khi refetch hoặc khi chuyển giữa các job. |
| `usePdfEditor` lưu thay đổi bằng vòng lặp `for ... await` gửi `PATCH` cho **toàn bộ** `runpodDetails` (kể cả mục không sửa), không khóa chỉnh sửa khi `isSaving`, và thiếu `beforeunload`. | Request tuần tự thừa gây chậm và tăng tỷ lệ lỗi giữa chừng (**Partial Failure**); `onSuccess` gọi `setDraft(null)` ghi đè thao tác đang làm (**Race Condition**). | Mất trắng công chỉnh sửa bounding box nếu thao tác trong lúc đang lưu hoặc lỡ tay F5/đóng tab; gửi hàng chục request không cần thiết. |
| Xóa Job/PDF ở trang chi tiết gọi `invalidateQueries` trước khi unmount; `Pagination` không kẹp lại `page` khi `total` giảm. | Component chi tiết vẫn đang mount trong lúc router chuyển trang nên prefix invalidation lập tức refetch chính item vừa xóa. | Bắn request lỗi `404` thừa và có thể flash lỗi lên UI; xóa mục cuối ở trang N gây màn hình trống `"Page N of N-1"`. |
| Mật khẩu gồm 8 dấu cách vượt qua `updatePasswordSchema` nhưng bị `.trim() !== ""` ở `users.ts` bỏ qua âm thầm; lỗi bước 2 khi đổi password không invalidate cache user. | Logic validate giữa schema và API client mâu thuẫn nhau; cập nhật 2 bước không nguyên tử. | Modal đóng như đã đổi mật khẩu thành công nhưng thực chất không đổi; giao diện hiển thị thông tin user cũ lệch với database. |

### 1.4. Bug chức năng cốt lõi & Runtime Safety

| Vấn đề ban đầu | Lý do phải giải quyết | Tác động thực tế nếu không xử lý |
| :--- | :--- | :--- |
| Trên `ShelfEditor`, non-admin (`canEdit = false`) click vào 1 kệ làm polygon đó biến mất và khóa toàn ảnh (`pointerEvents: "none"`). | `draft` bị ép `null` nhưng `selectedId` vẫn được set, lọc bỏ mục đó khỏi `unselectedItems` trong khi `EditablePolygon` không render. | Hỏng hoàn toàn trải nghiệm xem kệ của người dùng không phải admin. |
| `EditItemModal` gọi `dialogRef.current?.showModal()` trong `useEffect` không guard `!dialog.open` và không cleanup `close()`. | React 19 **Strict Mode** chạy `mount -> cleanup -> mount` ở dev; gọi `showModal()` trên `<dialog>` đang mở ném `DOMException: InvalidStateError`. | Crash trang Shelf Editor ngay khi mở modal ở môi trường phát triển. |
| Form Auth thiếu `try/catch/finally` quanh `authClient.signIn` / `signUp` / `signOut`; sau khi đăng xuất không điều hướng về `/login`. | Khi lỗi mạng làm `Promise` reject (**Unhandled Promise Rejection**), `setIsLoading(false)` không chạy. | Nút đăng nhập/đăng ký bị kẹt loading vĩnh viễn; đăng xuất xong vẫn bị giữ lại trên tuyến bảo vệ `/dashboard`. |
| Các lỗi biên trên Canvas/SVG/Upload: kéo-thả PDF không check định dạng, `mouseToRatio` không chặn chia `0`, `crypto.randomUUID()` lỗi ở HTTP LAN, `EditablePolygon` thiếu `onPointerCancel`/`touch-none`, `StaticPolygon` đọc `points[0]` không check rỗng. | Dữ liệu thực tế và thiết bị người dùng đa dạng (kéo-thả nhầm file, truy cập LAN HTTP không có secure context, màn hình cảm ứng). | Sinh tọa độ `NaN`, crash `TypeError` khi mở trên IP LAN nội bộ, kẹt trạng thái kéo khi trình duyệt hủy gesture. |

### 1.5. Hiệu năng & Trải nghiệm tương tác (Performance & UX)

| Vấn đề ban đầu | Lý do phải giải quyết | Tác động thực tế nếu không xử lý |
| :--- | :--- | :--- |
| 7 lệnh `console.log` nằm trong **Hot Path** (`onMouseMove`, `onPointerMove`); `MagnifierLens` re-render toàn bộ `<BoxLayer>` ở 60fps và chỉ đo `imageSize` lúc `onMouseEnter`. | Các sự kiện di chuột/kéo chạy 60–120 lần/giây. | Tụt FPS, giật khung hình khi phóng đại/kéo ảnh PDF lớn, lệch tỉ lệ kính lúp khi đổi zoom hoặc resize cửa sổ. |
| `PageThumbnail` gắn `hidden` (`display: none`) khi loading, không kiểm tra `img.complete`; `PageImage` vẫn vẽ `BoxLayer` lên ảnh lỗi; `ShelfEditor` không đóng được toast lỗi và hiện trùng lỗi khi mở modal. | Ảnh đã nằm trong cache có thể hoàn tất trước lúc gắn `onLoad`; lỗi tải ảnh cần tách rõ khỏi trạng thái hiển thị box. | Kẹt skeleton vĩnh viễn trên ảnh cached, giao diện lỗi rối mắt hoặc treo toast vĩnh viễn. |
| Thiếu chống **Double-Submit** (`Ban`/`Unban`/`Cancel`), thiếu phím `Esc` cho modal user, `DeleteButton` thiếu `finally` + cho `Esc` lúc đang xóa, `ShelfRow` không reset tên khi `Rename`, typo `items-eznd` / `"Editingl"`. | Thao tác thực tế của quản trị viên thường bấm nhanh hoặc dùng phím tắt. | Gửi trùng request, đóng nhầm modal khi đang xử lý, lệch layout form và chữ hiển thị sai. |

### 1.6. Vệ sinh codebase & Tooling

| Vấn đề ban đầu | Lý do phải giải quyết | Tác động thực tế nếu không xử lý |
| :--- | :--- | :--- |
| Thiếu fail-fast cho `NEXT_PUBLIC_API_URL`; `tsconfig.json` có đường dẫn không tồn tại; còn dependencies thừa (`sharp`, `@types/sharp`, `@tanstack/react-query-devtools`), `@tanstack/eslint-plugin-query` chưa bật, và **Dead Code** (`getUser`, `setRole`, `polygonToBBox`), lệch tên `EditItemModal.tsx` vs `ItemEditModal`. | Giữ dependency tối giản, phát hiện lỗi cấu hình và lỗi React Query ngay lúc build/lint thay vì chờ runtime. | URL hỏng dạng `"undefined/..."`, cài dư native binary (`sharp`), bỏ lỡ cảnh báo lint của TanStack Query và gây nhiễu khi tìm code. |

---

## Phần 2: Thiết kế lại từ đầu theo First Principles (Không phụ thuộc base code cũ)

Nếu bắt đầu xây dựng `admin-fe` từ trang giấy trắng cho đúng bài toán này — **tránh over-engineering**, bám sát đặc thù của một **Internal AI/CV Admin Dashboard + Annotation Tool** trên Next.js 16 + React 19 + TypeScript + TanStack Query + Better Auth — kiến trúc phù hợp nhất sẽ như sau:

### 2.1. Phân tách bản chất bài toán trước khi chọn công cụ

Ứng dụng này thực chất gồm **2 loại màn hình có bản chất kỹ thuật khác nhau**:
1. **Admin Management Views** (Dashboard tổng quan, Jobs, Products, Users, danh sách PDF): Chủ yếu là đọc/lọc/phân trang/CRUD + phân quyền theo role → ưu tiên đơn giản, kiểm soát quyền chặt, phản hồi nhanh, không cần SEO.
2. **Interactive CV Annotation Workspaces** (`ShelfEditor` SVG polygon & `PdfViewer` bounding-box): Tương tác đồ họa tần suất cao (zoom, pan, drag, resize, magnifier, draft state) → **chắc chắn là Client Component**, ưu tiên hiệu năng 60fps, tính nguyên tử khi lưu và an toàn trạng thái.

---

### 2.2. Kiến trúc tổng thể & 8 quyết định thiết kế từ gốc

#### 1. Same-Origin BFF / Proxy thay vì gọi trực tiếp Cross-Origin từ trình duyệt
* **Thiết kế:** Cấu hình `rewrites()` trong `next.config.ts` (hoặc 1 Route Handler catch-all mỏng `/api/backend/[...path]`) để chuyển tiếp mọi request `/api/*` từ trình duyệt sang biến môi trường **server-only** `BACKEND_URL` (ví dụ `http://backend:8080` trong Docker hoặc `http://localhost:8080` khi dev).
* **Lý do:**
  * Trình duyệt chỉ giao tiếp **Same-Origin** với Next.js → loại bỏ hoàn toàn rắc rối CORS, `SameSite` cookie khi deploy tách domain (`admin.company.com` vs `api.company.com`), kể cả cho thẻ `<img>` và SVG `<image>`.
  * `proxy.ts` và Server Components luôn đọc được cookie phiên đáng tin cậy trên mọi môi trường.
  * Không cần `NEXT_PUBLIC_API_URL` (build 1 Docker image duy nhất, đổi `BACKEND_URL` lúc runtime cho Dev/Staging/Prod).

#### 2. Cấu trúc thư mục Feature-First đồng nhất trong `src/`
* **Thiết kế:** Mọi domain nghiệp vụ đều tổ chức theo cùng 1 quy luật, không chia nửa ở `features/` nửa ở `components/` + `lib/`:

```text
src/
├── proxy.ts                      # Optimistic cookie redirect cho nhánh (protected)
├── app/
│   ├── layout.tsx                # Root shell (fonts, globals.css, Providers)
│   ├── error.tsx / global-error.tsx / not-found.tsx
│   ├── (auth)/                   # Route Group: /login, /register
│   │   ├── layout.tsx            # Khung căn giữa chung + redirect /dashboard nếu đã có session
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   └── (protected)/              # Route Group: toàn bộ khu vực yêu cầu đăng nhập
│       ├── layout.tsx            # Server Component: verifySession() -> truyền Session xuống shell + Sidebar
│       ├── error.tsx             # Error Boundary giữ nguyên Sidebar khi 1 trang con lỗi
│       └── dashboard/
│           ├── page.tsx          # Compose trực tiếp <ActivityPanel />, <StatsBar />, {isAdmin && <UsersPanel />}
│           ├── jobs/
│           │   ├── page.tsx
│           │   └── [id]/
│           │       ├── page.tsx
│           │       └── shelves/page.tsx
│           ├── pdf/
│           │   ├── page.tsx
│           │   └── [id]/page.tsx
│           └── products/page.tsx
├── features/                     # Mỗi domain tự khép kín (chỉ import từ @/lib & @/components/ui)
│   ├── auth/                     # api.ts, schema.ts, components/{LoginForm,RegisterForm}
│   ├── users/                    # api.ts, queries.ts, schema.ts, types.ts, components/
│   ├── jobs/                     # api.ts, queries.ts, types.ts, components/
│   ├── products/                 # api.ts, queries.ts, types.ts
│   ├── shelves/                  # api.ts, queries.ts, types.ts, utils/, hooks/, components/
│   └── pdf/                      # api.ts, queries.ts, types.ts, utils/, hooks/, components/
├── components/ui/                # Chỉ UI primitive thuần (không chứa logic nghiệp vụ)
│   ├── Modal.tsx                 # Wrapper <dialog> duy nhất chuẩn Strict Mode + Esc + a11y
│   ├── ConfirmDialog.tsx         # Dựng trên Modal.tsx (thay cho DeleteButton tự quản dialog)
│   ├── Pagination.tsx
│   └── StatusBadge.tsx
└── lib/                          # Hạ tầng kỹ thuật dùng chung
    ├── env.ts                    # Validate env bằng Zod
    ├── api-client.ts             # apiFetch + ApiError(status, message) + redirect 401 an toàn
    ├── auth-client.ts
    └── session.ts                # Server DAL: verifySession() + getOptionalSession()
```

#### 3. Composition thông thường thay cho Parallel Routes ở trang `/dashboard`
* **Thiết kế:** `app/(protected)/dashboard/page.tsx` là **1 trang bình thường** ghép 3 component panel thay vì 3 Parallel Slots (`@activity`, `@admin`, `@user`) + `page.tsx { return null }`.
* **Lý do:**
  * 3 khối trên trang tổng quan không có sub-route độc lập hay điều hướng riêng theo từng slot — dùng Parallel Routes chỉ tăng độ phức tạp mà không dùng tới năng lực chính của nó.
  * Với `page.tsx` là Server Component, `{isAdmin && <UsersPanel />}` quyết định ngay trên server → **user thường không hề tải JS hay nhận UI của màn quản lý Users**.

#### 4. Truyền Session từ Server xuống Client (Session Propagation — 1 nguồn xác thực duy nhất)
* **Thiết kế:** `app/(protected)/layout.tsx` gọi `verifySession()` 1 lần trên server, rút gọn thành DTO an toàn (`id`, `name`, `username`, `role`, `impersonatedBy`) và đưa vào `SessionProvider` (hoặc props) kết hợp với `authClient.useSession()` chỉ để đồng bộ khi có mutation `impersonate`/`signOut`.
* **Lý do:** Tránh tình trạng Server vừa gọi `/api/auth/get-session` xong, xuống Client 3–4 component lại tiếp tục gọi `/api/auth/get-session` thêm lần nữa và chớp trạng thái `"Loading…"` ở header/role check.
* Đồng thời `app/(auth)/layout.tsx` gọi `getOptionalSession()`: nếu user đã đăng nhập mà mở `/login` hoặc `/register` thì tự `redirect("/dashboard")`.

#### 5. Một `<Modal>` Primitive dùng chung thay cho việc mỗi form tự cài đặt dialog
* **Thiết kế:** Xây dựng 1 component `components/ui/Modal.tsx` bọc thẻ `<dialog>` native (đã giải quyết triệt để Strict Mode cleanup, `onCancel` chặn `Esc` khi `busy`, click backdrop, `aria-labelledby`, nút đóng).
* **Lý do:** Toàn bộ `ConfirmDialog`, `CreateUserForm`, `UpdateUserForm`, `EditItemModal` đều dùng chung 1 nền tảng modal nhất quán, tự động có đầy đủ accessibility và không lặp lại boilerplate `useEffect` / `keydown` ở 4 file khác nhau.

#### 6. Chuẩn hóa TanStack Query với `queryOptions()` + `ApiError`
* **Thiết kế:**
  * Mỗi feature định nghĩa một object `queries.ts` nhỏ dùng `queryOptions()` của TanStack Query v5 (chứa luôn cả `queryKey` và `queryFn`).
  * `apiFetch` ném `ApiError(status, message)`. Trong `Providers`, `retry` chỉ tắt cho lỗi `4xx` (`status >= 400 && status < 500`) và retry tối đa 1 lần cho lỗi mạng thoáng qua / `5xx`.
* **Lý do:** Giữ code cực gọn (không cần Query Key Factory cầu kỳ), nhưng đảm bảo `useQuery`, `invalidateQueries`, `removeQueries`, `setQueryData` luôn dùng đúng 1 key duy nhất — tránh triệt để lỗi gõ lệch key hoặc quên invalidate bộ đếm thống kê.

#### 7. Thiết kế Annotation Editors theo State Machine rõ ràng & Atomic Batch Save
* **Với `ShelfEditor`:**
  * Mô hình hóa trạng thái editor bằng **Discriminated State Machine** (ví dụ: `{ mode: "idle" } | { mode: "editing-polygon"; itemId: string; points: Polygon } | { mode: "editing-info"; itemId: string }`), và chặn chuyển sang trạng thái sửa ngay từ `dispatch` khi `!canEdit`. Về mặt kiểu dữ liệu TypeScript, trạng thái vô lý như "non-admin đang sửa polygon" không thể tồn tại.
  * Tách riêng 2 `useMutation`: 1 cho lưu polygon, 1 cho lưu metadata info → không cần logic che toast trùng lặp giữa 2 luồng UI.
* **Với `PdfViewer`:**
  * Phối hợp backend thiết kế **1 endpoint Atomic Batch Save** (`PUT /pdf/:id/annotations`) nhận đồng thời danh sách box sửa + box thêm tay và xử lý trong **1 database transaction**. Client chỉ gửi đúng **1 HTTP request** → loại bỏ hoàn toàn bài toán N+1, `Promise.allSettled`, và **Partial Failure**.
  * Với `MagnifierLens`: Cập nhật vị trí kính lúp trực tiếp qua **DOM Ref** (`lensRef.current.style.transform = ...`) trong `onPointerMove` thay vì lưu `position` vào `useState` → **0 React re-render khi di chuột**, giữ 60–120fps ổn định dù trang có hàng trăm box.

#### 8. Testing tập trung vào ROI cao nhất (không viết test hình thức)
* **Thiết kế:** Dùng `vitest` (vốn đã có sẵn trong repo) để viết unit test tập trung cho đúng 2 lớp pure logic dễ sai ngầm nhất:
  1. Toán học tọa độ & biên hình học (`features/pdf/utils/{geometry,details}.ts`, `features/shelves/utils/{geometry,search}.ts`).
  2. Validation schemas (`auth.schema.ts`, `user.schema.ts`).
* **Lý do:** Chạy dưới 1 giây, không cần mock DOM/server cồng kềnh, nhưng bảo vệ trực tiếp toàn bộ thuật toán tọa độ bounding box / polygon và quy tắc kiểm tra dữ liệu đầu vào.

---

## Phần 3: So sánh chi tiết — Ban đầu vs Hiện tại vs Thiết kế từ đầu

| Tiêu chí | Dự án ban đầu (`4db3438`) | Dự án hiện tại (`9e88397`) | Thiết kế từ đầu (First Principles) |
| :--- | :--- | :--- | :--- |
| **Cấu trúc thư mục** | Pha trộn 3 kiểu (`app/components`, `app/lib`, `features/`, colocate không `_`); có **Bidirectional Coupling** `app/` ↔ `features/`. | Đã tách `components/`, `lib/`, `_components/`, `features/{pdf,shelves}/api/`; **0 vòng phụ thuộc**, nhưng domain vẫn chia đôi (`jobs`/`users`/`products`/`auth` ở `lib/`+`components/`, còn `pdf`/`shelves` ở `features/`). | Đồng nhất 100% Feature-First trong `src/features/*` cho mọi domain; `components/ui/` chỉ giữ UI primitive thuần. |
| **Routing & Dashboard Layout** | 5 Parallel Slots (`@sidebar`, `@activity`, `@admin`, `@user`, `@modal`) ở layout chung + `default.tsx` hàng loạt + `pathname === "/dashboard"` làm trắng nền khi mở modal. | Gom 3 slot vào `app/dashboard/(overview)/`, xóa `@modal` + `default.tsx` + `DashboardShell`; sạch và đúng chuẩn App Router hơn nhiều. | Bỏ hẳn Parallel Routes ở trang tổng quan; dùng **Composition** bình thường trên Server Component `page.tsx` + 2 Route Group `(auth)` và `(protected)`. |
| **Auth, Cookie & Networking** | Không có `proxy.ts`, không có DAL server, không xử lý `401`, lộ `/api/images` Path Traversal, `.env` trong Git. | Có `proxy.ts` + `lib/dal.ts` + `lib/api-client.ts` xử lý `401` + bỏ image route + sạch `.env`. Vẫn gọi Cross-Origin qua `NEXT_PUBLIC_API_URL` và double-fetch session ở client. | **Same-Origin BFF/Proxy** (`rewrites` → server-only `BACKEND_URL`), loại bỏ hoàn toàn vấn đề CORS/`SameSite` khi deploy; truyền `session` từ Server xuống Client tránh double-fetch; `(auth)` tự redirect nếu đã đăng nhập. |
| **API Client & Error Handling** | Lặp `fetch` ở 4 file, mất `body.message` ở `jobs`/`products`, không kiểm tra `API_URL`, `QueryClient` retry 3 lần kể cả `401`. | Tập trung qua `lib/api-client.ts`, đọc `body.message`, chặn gọi lặp `redirectToLogin`, fail-fast `config.ts`. Đặt `retry: false` cho mọi lỗi. | `ApiError(status, message)` + `retry` thông minh (tắt `4xx`, retry 1 lần cho lỗi mạng/`5xx`) + `queryOptions()` đồng bộ query key theo từng feature. |
| **Error & NotFound Boundaries** | Không có `error.tsx`, `global-error.tsx`, `not-found.tsx`. | Có đủ `app/error.tsx`, `app/global-error.tsx` (kèm CSS), `app/not-found.tsx`. Lỗi ở trang con `/dashboard/*` thay toàn bộ màn hình (ẩn sidebar). | Thêm `app/(protected)/error.tsx` để khi lỗi xảy ra ở 1 trang con thì **Sidebar vẫn giữ nguyên** cho người dùng chuyển trang khác. |
| **Quản lý State (`ShelfEditor`)** | `useState(initialItems)` gây Stale State, non-admin làm biến mất polygon, `EditItemModal` crash Strict Mode, 1 mutation dùng chung gây trùng toast lỗi. | Dùng trực tiếp Query data + `key={id}`, chặn non-admin chọn sửa, sửa Strict Mode `<dialog>`, ẩn toast khi mở modal. | **Discriminated State Machine** đảm bảo an toàn trạng thái ngay ở mức type + tách riêng mutation cho polygon và metadata. |
| **Lưu dữ liệu (`PdfViewer`)** | Vòng lặp tuần tự N+1 `PATCH`, Race Condition mất sửa khi `isSaving`, thiếu `beforeunload`. | Chỉ gửi mục thay đổi song song qua `Promise.allSettled`, khóa sửa khi `isSaving`, đã có `beforeunload`. Vẫn phụ thuộc nhiều request rời nếu sửa nhiều mục. | **Atomic Batch Save** (`PUT /pdf/:id/annotations`) trong 1 DB transaction → 1 request duy nhất, không bao giờ xảy ra Partial Failure. |
| **Hiệu năng `MagnifierLens`** | Spam `console.log` trên `mousemove`/`pointermove`, re-render cả `BoxLayer` 60fps, lệch `imageSize` khi zoom. | Xóa sạch `console.log`, bọc `memo(BoxLayer)`, cập nhật động `imageSize`. Vẫn gọi `setPosition` React state ở 60fps. | Cập nhật vị trí kính lúp qua **DOM Ref (`translate3d`)** → 0 React re-render khi di chuột. |
| **Modal & Accessibility** | Trộn `<dialog>` và `<div>` overlay, thiếu `Esc`, không disable nút khi pending, `DeleteButton` thiếu `finally`. | Đã xử lý `Esc`, disable nút, `finally`, `onCancel` riêng lẻ ở từng file; nhưng vẫn giữ 2 cơ chế modal khác nhau (`<dialog>` vs `<div>` + `window.addEventListener`). | 1 component `components/ui/Modal.tsx` bọc `<dialog>` duy nhất cho toàn app — nhất quán hành vi, accessibility và không lặp code. |
| **Tooling & Testing** | Dư `sharp` + devtools, chưa bật `@tanstack/eslint-plugin-query`, có Dead Code, 0 unit test. | Đã dọn sạch dependencies thừa & Dead Code, bật `@tanstack/eslint-plugin-query` (0 lỗi lint/tsc). Vẫn 0 unit test. | Giữ bộ tooling sạch tương tự + viết unit test Vitest cho pure functions (hình học, tìm kiếm, Zod schema) để chống regression. |

### Đánh giá thực dụng cho trạng thái hiện tại của dự án
* **Những phần hiện tại ĐÃ ĐỦ TỐT (không cần đập đi làm lại):** Cấu trúc `app/dashboard/(overview)/` + `_components/` + `features/{pdf,shelves}/` + `proxy.ts` + `lib/dal.ts` + `lib/api-client.ts` hiện tại đã sạch, rõ ràng, 0 lỗi lint/typecheck và an toàn hơn rất nhiều so với ban đầu — hoàn toàn đủ vững cho quy mô dự án hiện tại.
* **Những phần từ thiết kế First Principles ĐÁNG ÁP DỤNG DẦN khi dự án phát triển tiếp:**
  1. Chuyển sang **Same-Origin Proxy (`rewrites`)** ngay khi chuẩn bị deploy lên Docker / Staging / Production tách domain.
  2. Gộp endpoint **Atomic Batch Save** phía NestJS khi lượng box trên mỗi PDF lớn lên.
  3. Chuẩn hóa 1 component `<Modal>` dùng chung khi xuất hiện thêm các dialog nghiệp vụ mới.
  4. Bổ sung unit test Vitest cho `features/*/utils/` và `lib/schemas/`.

---

## Phần 4: Giải thích khái niệm & từ khóa quan trọng

* **First-Principles Thinking**: Tư duy phân tích từ bản chất cốt lõi của bài toán thay vì đi vá hoặc bám theo giải pháp/cấu trúc có sẵn.
* **BFF (Backend-for-Frontend) / Same-Origin Proxy**: Tầng trung gian ngay trên server Next.js (qua `rewrites` hoặc Route Handler) nhận request cùng origin từ trình duyệt rồi chuyển tiếp sang backend nội bộ, giúp loại bỏ vấn đề CORS và `SameSite` cookie.
* **Composition vs Parallel Routes**: *Composition* là ghép các component con bình thường trong 1 `page.tsx`; *Parallel Routes* (`@slot`) là cơ chế định tuyến độc lập cho từng vùng màn hình — chỉ nên dùng khi từng vùng thực sự cần sub-route hoặc trạng thái điều hướng riêng.
* **Session Propagation**: Truyền dữ liệu phiên đã xác thực từ Server Component xuống Client qua props/Context để tránh gọi lặp API lấy session ở trình duyệt.
* **Atomic Batch Save (Database Transaction)**: Gửi toàn bộ thay đổi trong một request duy nhất và thực thi trong một giao dịch cơ sở dữ liệu — hoặc tất cả cùng thành công, hoặc rollback toàn bộ nếu có lỗi, loại bỏ hoàn toàn **Partial Failure**.
* **Discriminated State Machine**: Cách mô hình hóa trạng thái bằng union type có trường phân biệt (`mode`), giúp TypeScript ngăn chặn các tổ hợp trạng thái bất hợp lệ ngay lúc biên dịch (thay vì dùng nhiều biến `useState` rời rạc dễ xung đột nhau).
* **DOM Ref Mutation vs React State**: Với các tương tác tần suất cực cao (như di chuyển kính lúp theo tọa độ chuột 60–120fps), cập nhật CSS trực tiếp lên DOM qua `ref` tránh hoàn toàn chi phí diffing/re-render của React.
* **`queryOptions()` (TanStack Query v5)**: Helper định nghĩa gộp `queryKey` và `queryFn` vào một đối tượng có kiểu dữ liệu đầy đủ, giúp tái sử dụng nhất quán giữa `useQuery`, `prefetchQuery`, `invalidateQueries` và `setQueryData`.
* **Path Traversal**: Lỗ hổng bảo mật cho phép kẻ tấn công chèn chuỗi như `../` vào tên tệp để thoát ra khỏi thư mục dự kiến và đọc tệp nhạy cảm trên máy chủ.
* **Cache Isolation**: Đảm bảo dữ liệu lưu trong bộ nhớ cache của một phiên/vai trò không bị rò rỉ hoặc hiển thị sang phiên/vai trò khác sau khi đổi tài khoản hoặc impersonate.
* **ROI of Testing (Return on Investment)**: Mức độ giá trị bảo vệ lỗi nhận lại so với công sức viết và bảo trì test — ưu tiên test các hàm tính toán thuần túy, dễ sai ngầm và chạy nhanh trước.
