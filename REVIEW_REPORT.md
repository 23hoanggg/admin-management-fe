# Code Review Report — `admin-fe`

- **Cập nhật lần cuối:** 2026-12-25
- **Trạng thái mã nguồn:** Nhánh `main` (commit `3dfe6e4` + working tree hiện tại: `app/lib/dal.ts`, `app/lib/api-client.ts`, `app/lib/api/*`, `app/providers.tsx`, `app/dashboard/layout.tsx`, `app/dashboard/DashboardShell.tsx`, `features/shelves/components/{ShelfEditor,ImageArea,EditItemModal}.tsx`, `features/shelves/hooks/useShelfEditor.ts`)
- **Kiểm tra tĩnh:** `pnpm lint` (0 lỗi), `pnpm exec tsc --noEmit` (0 lỗi)
- **Nguyên tắc báo cáo:** Chỉ ghi nhận vấn đề, vị trí và tác động (Issues Only — không kèm giải pháp); phạm vi đánh giá bám sát quy mô một ứng dụng admin nội bộ trên Next.js 16 + React 19 + TanStack Query v5 + Better Auth.

---

## Tổng quan Checklist

| Nhóm | Đã xử lý (`[x]`) | Còn lại (`[ ]`) | Trọng tâm |
| :--- | :---: | :---: | :--- |
| **Resolved** | 8 | — | Đã xử lý toàn bộ P0 (bảo mật, `401`, Shelf Editor non-admin, Strict Mode `EditItemModal`) |
| **P0 — Critical** | — | 0 | Đã xử lý hết (0 issue còn lại) |
| **P1 — High** | — | 5 | Lỗi nền trắng modal auth, rò rỉ cache phiên, kẹt loading auth, N+1/race condition PDF save, stale state & `console.log` hot path |
| **P2 — Medium** | — | 5 | Thiếu Error/NotFound boundaries & lệch cấu trúc App Router, URL encoding/validation user, refetch 404 & pagination, lỗi upload/canvas, typing DAL & lặp API boilerplate |
| **P3 — Low** | — | 4 | Typo CSS/UI, UX/accessibility nhỏ, dependencies thừa/dead code, coding convention |

---

## Đã xử lý (Resolved)

- [x] **[Security / Route Handler]** Xóa endpoint không xác thực `app/api/images/[imageName]/route.ts` (lỗ hổng Path Traversal + không check auth + nén AVIF trực tiếp) và ảnh nguồn `storage/images/IMG_6392.jpeg`; chuyển `app/dashboard/jobs/[id]/shelves/page.tsx` sang `jobEditorImageUrl(id)` có `encodeURIComponent(id)`.
- [x] **[Security / Git]** Gỡ `.env` khỏi Git index và toàn bộ lịch sử commit (cả local `main` lẫn `origin/main`), xóa ngoại lệ `!.env` trong `.gitignore`, bổ sung `.env.example`.
- [x] **[Config]** Validate fail-fast cho `NEXT_PUBLIC_API_URL` và chuẩn hóa loại bỏ dấu `/` dư ở cuối trong `app/lib/config.ts`.
- [x] **[Config]** Xóa entry sai chính tả `"features/shelves/components/ItemEditModel"` trong `tsconfig.json`.
- [x] **[Auth / Routing]** Bổ sung `proxy.ts` (Next.js 16 convention) chặn sơ bộ `/dashboard/:path*` (đã bỏ `console.log(sessionCookie)`), tạo `app/lib/dal.ts` và tách `app/dashboard/layout.tsx` thành Server Component gọi `verifySession()` để chặn Cookie Spoofing ở lần tải trang đầu tiên.
- [x] **[P0-1 / Auth & API Client]** Tạo `app/lib/api-client.ts` (`ApiError` giữ HTTP status + `apiFetch` dùng chung và đọc `body.message`), chuẩn hóa toàn bộ `app/lib/api/{jobs,pdf,products,users}.ts` (kèm `encodeURIComponent(id)` trong `pdf.ts`), và cấu hình `QueryCache`/`MutationCache` + không retry 4xx trong `app/providers.tsx` để dọn cache và redirect `/login` khi gặp `401 Unauthorized`.
- [x] **[P0-2 / Shelf Editor non-admin]** Chặn chọn chỉnh sửa khi `canEdit === false` trong `features/shelves/components/ShelfEditor.tsx` và chỉ kích hoạt `editingId` trong `features/shelves/components/ImageArea.tsx` khi có `draft`, khắc phục lỗi biến mất polygon và khóa tương tác toàn ảnh cho non-admin.
- [x] **[P0-3 / EditItemModal Strict Mode]** Thêm guard `!dialog.open` + cleanup `dialog.close()` trong `useEffect`, xử lý `Esc` qua `onCancel` (tránh Strict Mode cleanup đóng nhầm modal), truyền `isSaving`/`error` + `mutation.reset()` khi đóng, và chặn submit khi `name`/`shelfDigit` rỗng trong `features/shelves/components/EditItemModal.tsx`, `ShelfEditor.tsx`, `useShelfEditor.ts`.

---

## P0 — Critical (Cần xử lý trước tiên)

*(Không còn issue P0 nào — toàn bộ mục P0 đã được xử lý.)*

---

## P1 — High (Ưu tiên cao)

- [ ] **[P1-1] Mở modal `/login` hoặc `/register` từ Dashboard làm trắng nền & `@modal` không tự đóng khi soft-navigate**
  - **Vị trí:** `app/dashboard/DashboardShell.tsx:22-45`, `app/dashboard/page.tsx:1-3`, `app/dashboard/@modal/default.tsx`
  - **Vấn đề & tác động:**
    - `DashboardShell` dùng `pathname === "/dashboard"` để quyết định hiển thị 3 slot chính (`activity`, `user`, `admin`). Khi **Intercepting Route** `@modal/(..)login` kích hoạt, URL đổi thành `/login` → `isDashboardHome` thành `false`, layout unmount 3 slot chính và render `{children}` (`null`), khiến toàn bộ nền phía sau modal biến thành khoảng trắng và mất state cục bộ.
    - Slot `@modal` thiếu route trả về `null` (như `page.tsx` / catch-all), nên theo cơ chế **Soft Navigation** của **Parallel Routes**, nếu người dùng bấm `<Link>` chuyển trang trong khi modal đang mở thì modal không tự đóng.

- [ ] **[P1-2] Rò rỉ / Stale TanStack Query cache khi đổi tài khoản hoặc impersonate**
  - **Vị trí:** `app/components/auth/LoginForm.tsx:18-55`, `app/components/auth/RegisterForm.tsx:38-49`, `app/dashboard/@user/page.tsx:48-54`, `app/dashboard/@activity/page.tsx:29-35`
  - **Vấn đề & tác động:**
    - `LoginForm` và `RegisterForm` không gọi `queryClient.clear()` sau khi đăng nhập/đăng ký thành công, khiến dữ liệu của phiên trước (ví dụ từ Guest hoặc tài khoản cũ) vẫn còn trong bộ nhớ cache.
    - `impersonateMutation` và `stopImpersonateMutation` chỉ gọi `invalidateQueries()` thay vì dọn sạch cache: khi Admin impersonate sang user thường (`isAdmin` thành `false`, `enabled: false`), danh sách `["users", page]` vẫn tồn tại trong cache trình duyệt.

- [ ] **[P1-3] Kẹt trạng thái loading và thiếu xử lý lỗi mạng ở luồng Auth**
  - **Vị trí:** `app/components/auth/LoginForm.tsx:33-55`, `app/components/auth/RegisterForm.tsx:38-49`, `app/dashboard/@activity/page.tsx:24-35`
  - **Vấn đề & tác động:**
    - `authClient.signIn.username`, `signIn.anonymous`, `signUp.email` không bọc `try/catch/finally`: nếu mất kết nối mạng hoặc `fetch` reject, `setIsLoading(false)` không chạy khiến form bị khóa vĩnh viễn và phát sinh **Unhandled Promise Rejection**; `handleGuestLogin` cũng không xóa `errorMessage` cũ.
    - `handleLogout` không kiểm tra lỗi từ `authClient.signOut()` và không có trạng thái chống double-click; `stopImpersonateMutation.error` không được hiển thị ra UI.

- [ ] **[P1-4] Lưu PDF boxes gửi N+1 request tuần tự, rủi ro Partial Failure & Race Condition mất dữ liệu**
  - **Vị trí:** `features/pdf/hooks/usePdfEditor.ts:141-170`, `features/pdf/components/PdfViewer.tsx:72-97`
  - **Vấn đề & tác động:**
    - Bấm Save chạy vòng lặp `for ... await` gửi `PATCH` cho **toàn bộ** `runpodDetails` kể cả mục không hề sửa (**N+1 Request**).
    - Nếu một request giữa chừng lỗi, các request trước đó đã ghi lên server trong khi `draft` ở client vẫn giữ nguyên (**Partial Failure**).
    - Trong lúc `isSaving === true`, người dùng vẫn kéo/thêm/xóa box được trên `BoxLayer`, nhưng `onSuccess` gọi `setDraft(null)` và xóa sạch các chỉnh sửa vừa thực hiện (**Race Condition**). Ngoài ra không có cảnh báo rời trang khi có thay đổi chưa lưu.

- [ ] **[P1-5] Stale State ở `useShelfEditor` và `console.log` / re-render trong Hot Path ở PDF Viewer**
  - **Vị trí:** `features/shelves/hooks/useShelfEditor.ts:10`, `app/dashboard/jobs/[id]/shelves/page.tsx:41-46`, `features/pdf/components/MagnifierLens.tsx:32-55`, `features/pdf/hooks/useDragToScroll.ts:23, 36-39`, `features/pdf/components/PageImage.tsx:99`, `features/pdf/hooks/useBoxInteraction.ts:144`
  - **Vấn đề & tác động:**
    - `useShelfEditor` sao chép `initialItems` từ React Query vào `useState` 1 lần duy nhất lúc mount và `<ShelfEditor>` không có `key` theo `id` → dữ liệu bị **Stale State** khi đổi job hoặc khi React Query refetch nền.
    - Nhiều `console.log` nằm trong **Hot Path** (`onMouseMove` ở `MagnifierLens`, `onPointerMove` ở `useDragToScroll`) gây tụt FPS và spam console.
    - `MagnifierLens` gọi `setPosition` trên từng chuyển động chuột khiến React re-render toàn bộ `<BoxLayer>` bên trong kính lúp ở 60fps, đồng thời chỉ đo `imageSize` 1 lần tại `onMouseEnter` nên bị lệch tỉ lệ nếu zoom/resize cửa sổ.

---

## P2 — Medium (Ưu tiên trung bình)

- [ ] **[P2-1] Thiếu Error/NotFound Boundaries và cấu trúc Parallel Routes / thư mục pha trộn**
  - **Vị trí:** Toàn bộ `app/`, `app/dashboard/`, `app/components/`, `app/lib/`, `features/{pdf,shelves}/`
  - **Vấn đề & tác động:**
    - Không có `error.tsx`, `global-error.tsx`, `not-found.tsx` nên mọi uncaught render exception làm sập toàn ứng dụng thay vì cô lập theo từng route segment.
    - Các slot chỉ thuộc trang chủ `/dashboard` (`@activity`, `@admin`, `@user`) và `@sidebar` cố định đều đặt ở layout chung của `/dashboard/*`, tạo nhiều `default.tsx` thừa và buộc phải dùng `DashboardShell` để ẩn/hiện theo pathname.
    - Pha trộn 3 kiểu tổ chức (`features/` ở root, `app/components/` + `app/lib/` không có tiền tố private `_`, và colocate lẻ trong từng route) dẫn đến **Bidirectional Coupling** giữa `app/lib/api/{jobs,pdf}.ts` và `features/{shelves,pdf}/` (đồng thời import xuyên sâu bỏ qua **Barrel File** `index.ts`).

- [ ] **[P2-2] Lỗi kiểm tra mật khẩu toàn khoảng trắng & cập nhật user không nguyên tử**
  - **Vị trí:** `app/lib/schemas/user.schema.ts:30-38`, `app/components/users/UpdateUserForm.tsx:40`, `app/lib/api/users.ts:104-121`
  - **Vấn đề & tác động:**
    - Mật khẩu gồm 8 dấu cách vượt qua `updatePasswordSchema` nhưng bị điều kiện `input.password.trim() !== ""` trong `users.ts` bỏ qua âm thầm, đóng modal như thể đã đổi mật khẩu thành công.
    - `updateUser` gọi tuần tự 2 API (`updateUser` rồi `setUserPassword`): nếu bước 1 thành công nhưng bước 2 lỗi, `UpdateUserForm` không invalidate cache `["users"]` khiến UI lệch với database.

- [ ] **[P2-3] Refetch `404` thừa sau khi xóa chi tiết & lỗi phân trang vượt giới hạn**
  - **Vị trí:** `app/dashboard/jobs/[id]/page.tsx:32-38`, `app/dashboard/pdf/[id]/page.tsx:52-58`, `app/dashboard/@user/page.tsx:174-181`, `app/dashboard/pdf/page.tsx:204-211`, `app/dashboard/jobs/page.tsx:46-47`, `app/dashboard/products/page.tsx:28-31`
  - **Vấn đề & tác động:**
    - `JobDetailPage` và `PdfDetailPage` gọi prefix `invalidateQueries` trước khi `router.push(...)` kịp unmount trang chi tiết, kích hoạt refetch chính bản ghi vừa xóa và sinh lỗi `404` (có thể flash lỗi lên UI trước lúc chuyển trang).
    - Khi xóa mục cuối ở trang N hoặc tổng bản ghi giảm, `page` không được kẹp về `totalPages`, dẫn tới trạng thái hiển thị bảng trống cùng `"Page N of N-1"`.

- [ ] **[P2-4] Lỗi upload PDF, hiển thị lỗi/ảnh và edge cases hình học/touch trên Canvas & SVG**
  - **Vị trí:** `app/dashboard/pdf/PdfUploader.tsx`, `app/dashboard/pdf/page.tsx:35-38, 188`, `features/pdf/components/{PageImage,PageThumbnail}.tsx`, `features/shelves/components/{ShelfEditor,EditablePolygon,StaticPolygon}.tsx`, `features/pdf/utils/{geometry,details}.ts`
  - **Vấn đề & tác động:**
    - `PdfUploader`: kéo-thả (`onDrop`) không kiểm tra loại file `.pdf`; nút `Remove`/`Clear` không disable khi `isPending`; dùng `index` làm React `key` cho danh sách có xóa phần tử ở giữa.
    - `PdfListPage`: bỏ qua lỗi của `getPdfConfig` (khi lỗi thì uploader âm thầm biến mất); `window.open(..., "_blank")` thiếu `noopener,noreferrer`.
    - `PageImage` / `PageThumbnail`: không có UI fallback khi ảnh `onError` (vẫn vẽ `BoxLayer` đè lên ảnh vỡ); `PageThumbnail` có nguy cơ kẹt `isLoading = true` với ảnh đã cache sẵn hoặc khi props thay đổi.
    - `ShelfEditor`: toast `saveError` cố định không có nút đóng riêng, và dùng chung một `mutation` với `EditItemModal` nên lỗi lưu info hiển thị trùng cả bên trong modal lẫn toast phía sau backdrop (hoặc mở modal sẽ thấy lỗi cũ từ lần lưu polygon trước đó).
    - `geometry.ts` (`mouseToRatio`): không chặn chia cho `0` khi `rect.width === 0`; `details.ts`: `crypto.randomUUID().slice(0, 6)` lỗi `TypeError` khi truy cập qua HTTP LAN (non-secure context); `EditablePolygon` thiếu `onPointerCancel` và `touch-none`; `StaticPolygon` truy cập trực tiếp `points[0]` khi mảng có thể rỗng.

- [ ] **[P2-5] Kiểm tra kiểu runtime lỏng ở `dal.ts` & edge case đọc `message` ở `api-client.ts`**
  - **Vị trí:** `app/lib/dal.ts:35`, `app/dashboard/layout.tsx:23`, `app/lib/api-client.ts:24-26`
  - **Vấn đề & tác động:**
    - `app/lib/dal.ts:35` gán trực tiếp `await response.json()` (kiểu `any`) vào `ServerSession | null` mà không kiểm tra kiểu dữ liệu runtime cho các trường.
    - `await verifySession()` đặt trực tiếp ở top-level của `app/dashboard/layout.tsx` chặn chunk **Streaming** đầu tiên cho đến khi backend phản hồi `/api/auth/get-session`.
    - Trong `app/lib/api-client.ts:24-26`, nếu backend trả về `message: []` (mảng rỗng), `body.message.join(", ")` trả về chuỗi rỗng `""` và không rơi vào fallback `"Request failed: ${res.status}"`.

---

## P3 — Low (Dọn dẹp & Coding Convention)

- [ ] **[P3-1] Lỗi chính tả CSS/UI và empty state gây hiểu nhầm**
  - **Vị trí:** `app/dashboard/jobs/page.tsx:53` (`items-eznd`), `features/shelves/components/ItemCard.tsx:44` (`"Editingl"`), `features/shelves/components/InfoList.tsx:62-66` (khi danh sách rỗng ban đầu vẫn hiện `No product match ""`).

- [ ] **[P3-2] Lỗi UX nhỏ & Accessibility ở Modal, Form và Controls**
  - **Vị trí:** `app/dashboard/@user/page.tsx`, `app/components/DeleteButton.tsx`, `app/components/users/{CreateUserForm,UpdateUserForm}.tsx`, `app/components/auth/AuthModal.tsx`, `app/dashboard/jobs/[id]/ShelvesSection.tsx`
  - **Vấn đề & tác động:**
    - `@user/page.tsx`: `actionError` bỏ sót `removeMutation.error`; nút `Ban`/`Unban` không disable khi `isPending`.
    - `CreateUserForm`/`UpdateUserForm`: nút `Cancel` không disable khi `isPending`; `DeleteButton` đặt `setIsDeleting(false)` ngoài `finally` và cho phép `Esc` đóng dialog khi đang xóa; `ShelfRow` không reset `name` khi bấm `Rename` và không hỗ trợ `Enter`/`Esc`.
    - `StaticPolygon.tsx:34` và `ItemCard.tsx:27` vẫn gắn `cursor-pointer` khi `canEdit === false` dù thao tác click đã bị vô hiệu hóa ở chế độ chỉ xem.
    - Modal dùng song song 2 cơ chế không đồng nhất: `<dialog>` native (`DeleteButton`, `EditItemModal`) và `<div>` overlay tự dựng thiếu **Accessibility** (`role="dialog"`, `aria-modal`, phím `Esc`) ở `AuthModal`, `CreateUserForm`, `UpdateUserForm`.

- [ ] **[P3-3] Dependencies thừa, ESLint plugin chưa kích hoạt và Dead Code**
  - **Vị trí:** `package.json`, `eslint.config.mjs`, `app/lib/api/users.ts:107-125`, `features/shelves/utils/geometry.ts:14-24`
  - **Vấn đề & tác động:**
    - `sharp` và `@types/sharp` không còn được dùng sau khi xóa image Route Handler; `@tanstack/react-query-devtools` nằm trong `dependencies` nhưng không import ở đâu.
    - `@tanstack/eslint-plugin-query` cài trong `devDependencies` nhưng chưa khai báo trong `eslint.config.mjs`.
    - **Dead Code**: `getUser`, `setRole` (`app/lib/api/users.ts`) và `polygonToBBox` (`features/shelves/utils/geometry.ts`) không được gọi ở đâu.

- [ ] **[P3-4] Không nhất quán về Coding Convention**
  - **Vị trí:** Rải rác trong `app/` và `features/`
  - **Vấn đề & tác động:**
    - Tên file `EditItemModal.tsx` không khớp tên component export `ItemEditModal` / `ItemEditModalProps`; tên hàm API lệch nhau (`getProductsApi`, `pdfPageUrl`/`pdfThumbUrl` so với `list*`/`get*`).
    - Trộn 3 kiểu form submit event (`React.SubmitEvent`, `React.FormEvent`, `FormEvent`); lặp định nghĩa `Point` (`pdf.ts` vs `shelf.ts`), `User`, `formatTotalPages` và chuỗi `toLocaleString("en-GB")`; hardcode TanStack Query keys rải rác.
    - `/* eslint-disable @next/next/no-img-element */` tắt toàn file ở 3 file không ghi lý do; comment trộn ngôn ngữ và còn nhiều dòng `// console.log(...)` bị comment-out; trang `/login` và `/register` lặp nguyên khối layout wrapper, chưa có `metadata` cho các trang con.

---

## Giải thích khái niệm & từ khóa quan trọng

* **Partial Rendering**: Cơ chế của Next.js App Router chỉ render lại các route segment thay đổi khi chuyển trang client-side; các `layout.tsx` dùng chung phía trên được giữ nguyên và không chạy lại.
* **Streaming**: Cơ chế gửi từng phần giao diện từ server xuống trình duyệt ngay khi sẵn sàng thay vì chờ toàn bộ các lệnh `await` ở cấp layout hoàn tất.
* **Parallel Routes & Soft Navigation**: *Parallel Routes* cho phép render đồng thời nhiều slot (`@folder`) trong cùng layout; khi *Soft Navigation* (điều hướng client bằng `<Link>`), slot nào không khớp URL đích sẽ giữ nguyên trạng thái active cũ.
* **Intercepting Routes**: Quy ước `(.)`, `(..)` cho phép chặn một route khác để hiển thị ngay trong layout hiện tại (như modal) trong khi vẫn đổi URL trên thanh địa chỉ.
* **Stale State**: Trạng thái cục bộ (local state) đã lỗi thời so với nguồn dữ liệu thật (server hoặc TanStack Query cache).
* **N+1 Request & Partial Failure**: Gửi nhiều request riêng lẻ lần lượt cho từng phần tử thay vì chỉ gửi phần thay đổi; *Partial Failure* xảy ra khi một request giữa chừng thất bại khiến dữ liệu bị ghi nửa chừng, mất đồng bộ giữa client và server.
* **Race Condition**: Lỗi xảy ra khi hai thao tác bất đồng bộ diễn ra đan xen (ví dụ người dùng chỉnh sửa tiếp trong lúc request Save cũ đang chờ phản hồi) và kết quả trả về sau ghi đè làm mất thay đổi mới.
* **Unhandled Promise Rejection**: Một `Promise` bị reject do lỗi mạng/runtime nhưng không có `try/catch` hoặc `.catch()` xử lý.
* **Hot Path**: Đoạn code thực thi liên tục với tần suất cao (như `mousemove`, `pointermove`), nơi log thừa hoặc re-render toàn cây component gây tụt FPS rõ rệt.
* **Bidirectional Coupling & Barrel File**: *Bidirectional Coupling* là phụ thuộc hai chiều giữa hai tầng/module (`app/` ↔ `features/`); *Barrel File* (`index.ts`) là điểm export công khai duy nhất của một module để ẩn cấu trúc nội bộ.
* **Dead Code**: Hàm hoặc đoạn mã tồn tại trong dự án nhưng không bao giờ được gọi.
* **Accessibility (a11y)**: Mức độ hỗ trợ thao tác bàn phím và công cụ trợ năng (ví dụ phím `Esc`, `role="dialog"`, `aria-modal`, `aria-label`).
