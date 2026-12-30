# Code Review Report — `admin-fe`

- **Cập nhật lần cuối:** 2026-12-30
- **Trạng thái mã nguồn:** Nhánh `main`
- **Kiểm tra tĩnh:** `pnpm lint` (đã bật `@tanstack/eslint-plugin-query`, 0 lỗi), `pnpm exec tsc --noEmit` (0 lỗi)
- **Nguyên tắc báo cáo:** Chỉ ghi nhận vấn đề, vị trí và tác động (Issues Only — không kèm giải pháp); tách biệt hoàn toàn **Review Stage 1** (đã hoàn tất) và **Review Stage 2** (đánh giá độc lập theo hướng tận dụng cơ chế sẵn có của Next.js 16 / React 19 / HTML native / TanStack Query v5).

---

## Tổng quan theo Stage

| Giai đoạn | Đã xử lý (`[x]`) | Còn lại (`[ ]`) | Trạng thái | Phạm vi |
| :--- | :---: | :---: | :--- | :--- |
| **Review Stage 1** | 23 | 0 | Hoàn tất | Bảo mật, lỗi cốt lõi (P0/P1), state/data integrity, cấu trúc Next.js, UX & vệ sinh mã nguồn |
| **Review Stage 2 — High (`S2-H`)** | 1 | 0 | Hoàn tất | Lộ mật khẩu plaintext ra `console.log` trong `CreateUserForm` |
| **Review Stage 2 — Medium (`S2-M`)** | 4 | 5 | Đang mở | Cross-Origin vs `rewrites`/`redirects`, lặp session waterfall & `fetch` thô ở DAL, App Router conventions, URL `searchParams` & `safePage`, lỗi/polling/ảnh ở trang preview PDF |
| **Review Stage 2 — Low (`S2-L`)** | 0 | 4 | Đang mở | `not-found` cho dynamic route, phần tử HTML native (`<form>`/`<a>`), `staleTime`/`queryOptions` & query thống kê thừa ở `@admin`, slot `children` rỗng ở `(overview)` |

---

## Review Stage 2 — Framework-Native & Simplification (Đang mở: 9 items · Đã xử lý: 5)

> Vòng review độc lập với Stage 1, không ràng buộc vào cấu trúc hiện tại, tập trung vào các vấn đề có thể được xử lý gọn gàng hơn bằng cơ chế tích hợp sẵn của framework và trình duyệt (kèm các regression phát sinh trong quá trình refactor).

### Stage 2 — High (`S2-H`)

- [x] **[S2-H1] Lộ mật khẩu plaintext qua `console.log` trong `CreateUserForm`**
  - **Đã xử lý:** Đã xóa hoàn toàn hai lệnh `console.log(formData)` và `console.log(result)` trong `components/users/CreateUserForm.tsx`.

### Stage 2 — Medium (`S2-M`)

- [x] **[S2-M1] Parallel Routes trong `(overview)` chưa có sub-route độc lập**
  - **Đã xử lý:** Bổ sung sub-route độc lập `app/dashboard/(overview)/@activity/preview/[id]/page.tsx` cùng các file `default.tsx` (`(overview)/default.tsx`, `@admin/default.tsx`, `@user/default.tsx`) để giữ nguyên `@user` và `@admin` khi Soft Navigation lẫn Hard Navigation (F5), đồng thời cập nhật active state ở `Sidebar.tsx` và co gọn cột phải kèm `truncate` ở `@user/page.tsx`. *(Phần slot `children` rỗng còn lại được tách riêng sang `[S2-L4]`, các vấn đề phát sinh ở trang preview được ghi nhận tại `[S2-M7]` và `[S2-M8]`.)*

- [ ] **[S2-M2] Tự gọi Cross-Origin API & tự redirect `/` bằng `app/page.tsx` trong khi `next.config.ts` để trống**
  - **Vị trí:** `next.config.ts`, `app/page.tsx`, `lib/config.ts`, `lib/api-client.ts`, `lib/auth-client.ts`, `features/{shelves,pdf}/api/*`
  - **Vấn đề & tác động:**
    - `app/page.tsx` chỉ tồn tại để gọi `redirect("/dashboard")` trong pha render React, bỏ qua khai báo `redirects()` sẵn có ở tầng cấu hình `next.config.ts`.
    - Toàn bộ request từ trình duyệt đi thẳng Cross-Origin tới `NEXT_PUBLIC_API_URL` (nhúng cứng lúc build, phụ thuộc CORS và cùng host `localhost` để gửi cookie), bỏ qua cơ chế `rewrites()` Same-Origin sẵn có của Next.js; khi tách domain FE/BE, `proxy.ts` và `lib/dal.ts` có nguy cơ không đọc được cookie phiên.

- [ ] **[S2-M3] Lãng phí kết quả `verifySession()` ở `DashboardLayout` gây lặp request `useSession()` và tự `fetch` thô trong `lib/dal.ts`**
  - **Vị trí:** `app/dashboard/layout.tsx:12`, `lib/dal.ts:31-45`, `app/dashboard/(overview)/@activity/layout.tsx:16-20`, `app/dashboard/(overview)/@{activity,admin,user}/page.tsx`, `app/dashboard/jobs/[id]/page.tsx:19`, `app/dashboard/jobs/[id]/shelves/page.tsx:15`
  - **Vấn đề & tác động:**
    - `DashboardLayout` gọi `await verifySession()` nhưng bỏ qua giá trị trả về, khiến 6 Client Component con phải gọi tiếp `authClient.useSession()`, tự kiểm tra `enabled: !!session` và lặp lại `session?.user?.role === "admin"` → tạo **Request Waterfall** thừa trên mỗi lần tải trang.
    - `lib/dal.ts` tự `fetch` thô `/api/auth/get-session`, tự định nghĩa tay `ServerSession` và tự viết điều kiện check kiểu thủ công dù `better-auth` đã có sẵn client `getSession` kèm type và dự án đã cài sẵn `zod`.

- [x] **[S2-M4] Tự quản lý state từng input, `isLoading`, `errorMessage` và `try/catch` thủ công ở các form đơn giản**
  - **Đã xử lý:** Chuyển `LoginForm.tsx` và `RegisterForm.tsx` sang `useMutation` + `FormData` (bỏ `isLoading`, `errorMessage` state và khối `try/catch/finally` thủ công), đồng thời chuyển `CreateUserForm.tsx` và `UpdateUserForm.tsx` sang `FormData` + `defaultValue` (bỏ 4 `useState` controlled input và `onError` set state thủ công). *(Các regression phát sinh trong đợt refactor được ghi nhận riêng tại `[S2-H1]` và `[S2-M9]`.)*

- [ ] **[S2-M5] Chưa tận dụng các cơ chế sẵn có của App Router (`loading.tsx`, `metadata`, Auth layout & redirect chiều ngược)**
  - **Vị trí:** `app/dashboard/**`, `app/layout.tsx:16-19`, `app/login/page.tsx:1-11`, `app/register/page.tsx:1-11`, `lib/dal.ts:21-57`, `proxy.ts`
  - **Vấn đề & tác động:**
    - `app/login/page.tsx` và `app/register/page.tsx` lặp nguyên khối wrapper `<main className="flex min-h-dvh ..."><div className="panel ...">...</div></main>` giống hệt nhau ở cả 2 file thay vì dùng chung một `layout.tsx` theo cơ chế Route Group.
    - Người dùng đã có phiên đăng nhập hợp lệ khi truy cập `/login` hoặc `/register` không bị chuyển hướng ngược về `/dashboard` (vẫn thấy form đăng nhập/đăng ký); đồng thời `lib/dal.ts` hiện chỉ có `verifySession()` (luôn bắt buộc redirect `/login`), chưa tách hàm đọc session tùy chọn để kiểm tra phiên thật phía server (nếu kiểm tra ngược ở `proxy.ts` chỉ dựa trên sự tồn tại của cookie sẽ phát sinh rủi ro **Redirect Loop** khi cookie đã hết hạn).
    - Toàn bộ nhánh `/dashboard/**` là Client Component nên không khai báo được `metadata` dù `app/layout.tsx` đã định nghĩa `title.template: "%s · Management"`; không có `loading.tsx` nên Next.js bỏ qua **Partial Prefetching** cho Dynamic Routes.

- [ ] **[S2-M6] Nháy 1 nhịp bảng rỗng do `.slice()` dùng `page` chưa kẹp & lưu filter/page ở `useState` thay vì URL `searchParams`**
  - **Vị trí:** `app/dashboard/jobs/page.tsx:46-47`, `app/dashboard/products/page.tsx:28-31`, `components/Pagination.tsx:17-23`, `app/dashboard/pdf/page.tsx:28-31`, `app/dashboard/(overview)/@user/page.tsx:30`
  - **Vấn đề & tác động:**
    - Tại `jobs/page.tsx:46-47` và `products/page.tsx:28-31`, phép cắt `slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)` dùng trực tiếp `page` trước khi kẹp theo `totalPages`. Vì `Pagination.tsx` chỉ kéo `page` về `totalPages` bên trong `useEffect` (chạy **sau** khi render xong), mỗi khi tổng số mục giảm xuống dưới trang hiện tại, bảng bị nháy 1 khung hình rỗng (`No jobs yet.` / `No products found.`) trước khi tự nhảy về trang cuối hợp lệ.
    - Trạng thái `page`, `status`, `search` chỉ nằm trong `useState` cục bộ nên bị mất khi bấm **Back** từ trang chi tiết hoặc F5, bỏ qua cơ chế **URL State (`searchParams`)** có sẵn của trình duyệt/Next.js.

- [x] **[S2-M7] Thanh phiên đăng nhập (`Sign out` / `Stop impersonating`) biến mất khi mở `/dashboard/preview/[id]`**
  - **Đã xử lý:** Đưa thanh tiêu đề `Activity`, thông tin phiên đăng nhập, nút `Stop impersonating`, nút `Sign out` và hiển thị lỗi thao tác lên `app/dashboard/(overview)/@activity/layout.tsx`, đồng thời hạ sub-header của `@activity/preview/[id]/page.tsx` thành thanh điều hướng phụ (`<h3>`), giúp thanh tài khoản luôn hiện diện ổn định khi chuyển đổi giữa `/dashboard` và `/dashboard/preview/[id]`.

- [ ] **[S2-M8] Trang preview `/dashboard/preview/[id]` thiếu polling khi PDF đang xử lý, thiếu fallback ảnh lỗi và vẫn hiển thị `Open editor` khi lỗi**
  - **Vị trí:** `app/dashboard/(overview)/@activity/preview/[id]/page.tsx:16-21`, `app/dashboard/(overview)/@activity/preview/[id]/page.tsx:45-50`, `app/dashboard/(overview)/@activity/preview/[id]/page.tsx:114-120`
  - **Vấn đề & tác động:**
    - Không cấu hình `refetchInterval` như `app/dashboard/pdf/[id]/page.tsx:29-50`; vì mục *Recent PDF files* thường chứa file mới tải lên đang ở trạng thái `PENDING`/`PROCESSING`, màn hình preview bị kẹt ở `"No preview pages available yet."` cho đến khi người dùng tự tải lại trang.
    - Thẻ `<img>` không có `onError` fallback và không có phản hồi trạng thái đang tải khi chuyển trang `Prev`/`Next` (khác với `PageImage.tsx` và `PageThumbnail.tsx`), dẫn đến hiển thị biểu tượng ảnh vỡ mặc định khi ảnh lỗi hoặc giữ ảnh trang cũ không có tín hiệu phản hồi lúc mạng chậm.
    - Nút primary `Open editor` vẫn hiển thị bình thường ngay cả khi `isError` (ví dụ truy cập ID không tồn tại `404`), cho phép người dùng bấm tiếp sang `/dashboard/pdf/[id]` cũng lỗi.

- [x] **[S2-M9] Xử lý phím `Esc` và đồng bộ hành vi modal ở 4 component (`EditItemModal`, `DeleteButton`, `CreateUserForm`, `UpdateUserForm`)**
  - **Đã xử lý:** Chuẩn hóa đồng nhất cả 4 modal dùng native `<dialog>`, bật phím `Esc` để đóng khi không `isPending`/`isDeleting` (luôn chặn lúc đang xử lý request và dùng `event.preventDefault()` ở các modal điều khiển bằng state cha để giữ đồng bộ DOM–React), bật đóng khi bấm backdrop qua `onPointerDown` cho `EditItemModal` và `DeleteButton` (giữ tắt backdrop click ở form nhập liệu `CreateUserForm`/`UpdateUserForm` để tránh mất dữ liệu đang gõ), đồng thời khóa `<input>` + chặn double-submit lúc `isPending`, thêm guard `dialog.open` và gắn `key={editingUser.id}` cho `UpdateUserForm`.

### Stage 2 — Low (`S2-L`)

- [ ] **[S2-L1] Các trang chi tiết `[id]` không kích hoạt `app/not-found.tsx` khi tài nguyên không tồn tại**
  - **Vị trí:** `app/dashboard/jobs/[id]/page.tsx:46-48`, `app/dashboard/jobs/[id]/shelves/page.tsx:31-35`, `app/dashboard/pdf/[id]/page.tsx:71-73`, `app/dashboard/(overview)/@activity/preview/[id]/page.tsx:56-58`, `app/not-found.tsx`
  - **Vấn đề & tác động:** Khi truy cập ID không tồn tại (API trả `404`), trang chỉ in một dòng `<p>` màu đỏ rời rạc không có lối quay về và không phân biệt với lỗi `500`/lỗi mạng, trong khi `app/not-found.tsx` đã tồn tại nhưng không được kích hoạt cho các dynamic route.

- [ ] **[S2-L2] Chưa tận dụng đồng nhất phần tử HTML native (`<form>`, `<a>`)**
  - **Vị trí:** `app/dashboard/jobs/[id]/_components/ShelvesSection.tsx:114-184`, `app/dashboard/pdf/page.tsx:201-214`
  - **Vấn đề & tác động:**
    - **Rename ở `ShelvesSection.tsx`**: `<input>` (ở cột 1) và nút `Save` (`type="button"`, ở cột 4) nằm tách rời ngoài thẻ `<form>`, làm mất hành vi nhấn `Enter` để lưu có sẵn của trình duyệt (và cần chú ý quy tắc DOM của `<table>` không cho phép `<form>` bọc ngang qua `<tr>` hay nhiều `<td>`).
    - **Nút Download ở `app/dashboard/pdf/page.tsx`**: Dùng `<button>` gọi `window.open(...)` bằng JS thay vì thẻ `<a>` HTML chuẩn (lệch với `PdfToolbar.tsx`), làm mất khả năng mở bằng chuột giữa, chuột phải "Save link as" / "Copy link", và cần lưu ý thẻ `<a>` không có thuộc tính `disabled` native cho trạng thái chưa `COMPLETED`.
    - *(Phần `<dialog>` cho `CreateUserForm.tsx` và `UpdateUserForm.tsx` đã hoàn tất trong `[S2-M9]`.)*

- [ ] **[S2-L3] Chưa cấu hình `staleTime` cho `["pdf", "config"]`, chưa dùng `queryOptions()` & tải dư dữ liệu để đếm ở `@admin`**
  - **Vị trí:** `app/dashboard/pdf/page.tsx:34-37`, `app/providers.tsx:6-15`, `app/dashboard/(overview)/@admin/page.tsx`, `app/dashboard/**`
  - **Vấn đề & tác động:**
    - `configQuery` (`["pdf", "config"]`) dùng **`staleTime`** mặc định là `0`, khiến mỗi lần người dùng quay lại `/dashboard/pdf` hoặc chuyển tab trình duyệt quay về, ứng dụng đều gọi lại `GET /pdf/config` dù cấu hình upload (`maxFiles`, `maxFileSizeMb`, `statuses`) gần như tĩnh trong suốt phiên làm việc.
    - `queryKey` được viết cứng phân tán bằng mảng chuỗi ở nhiều file thay vì gom cùng `queryFn` qua **`queryOptions()`** có sẵn của TanStack Query v5.
    - `AdminSlot` tải toàn bộ mảng `listJobs()` chỉ để đọc `.length` và bắn thêm 2 request `listPdfConversions(1, 1)` rời rạc chỉ để đọc `.total`.

- [ ] **[S2-L4] Duy trì slot `children` rỗng (`page.tsx` & `default.tsx` đều `return null`) trong `app/dashboard/(overview)/`**
  - **Vị trí:** `app/dashboard/(overview)/page.tsx`, `app/dashboard/(overview)/default.tsx`, `app/dashboard/(overview)/layout.tsx:18`
  - **Vấn đề & tác động:** Cả 3 khu vực nội dung đều đặt trong named slots (`@activity`, `@user`, `@admin`) nên slot ngầm định `children` không render gì mà vẫn phải giữ thêm 2 file rỗng (`page.tsx` và `default.tsx`) chỉ để thỏa mãn quy ước fallback của Parallel Routes khi Hard Navigation.

---

## Review Stage 1 — Core Review & Hardening (Đã hoàn tất: 23/23)

> Lưu trữ kết quả của vòng review đầu tiên (bảo mật, bug cốt lõi, quản lý state/cache, cấu trúc Next.js và vệ sinh mã nguồn). Toàn bộ 23 hạng mục đã được xử lý và kiểm chứng.

- [x] **[Security / Route Handler]** Xóa endpoint không xác thực `app/api/images/[imageName]/route.ts` (lỗ hổng Path Traversal + không check auth + nén AVIF trực tiếp) và ảnh nguồn `storage/images/IMG_6392.jpeg`; chuyển `app/dashboard/jobs/[id]/shelves/page.tsx` sang `jobEditorImageUrl(id)` có `encodeURIComponent(id)`.
- [x] **[Security / Git]** Gỡ `.env` khỏi Git index và toàn bộ lịch sử commit (cả local `main` lẫn `origin/main`), xóa ngoại lệ `!.env` trong `.gitignore`, bổ sung `.env.example`.
- [x] **[Config]** Validate fail-fast cho `NEXT_PUBLIC_API_URL` và chuẩn hóa loại bỏ dấu `/` dư ở cuối trong `app/lib/config.ts`.
- [x] **[Config]** Xóa entry sai chính tả `"features/shelves/components/ItemEditModel"` trong `tsconfig.json`.
- [x] **[Auth / Routing]** Bổ sung `proxy.ts` (Next.js 16 convention) chặn sơ bộ `/dashboard/:path*` (đã bỏ `console.log(sessionCookie)`), tạo `app/lib/dal.ts` và tách `app/dashboard/layout.tsx` thành Server Component gọi `verifySession()` để chặn Cookie Spoofing ở lần tải trang đầu tiên.
- [x] **[P0-1 / Auth & API Client]** Tạo `app/lib/api-client.ts` (`ApiError` giữ HTTP status + `apiFetch` dùng chung và đọc `body.message`), chuẩn hóa toàn bộ `app/lib/api/{jobs,pdf,products,users}.ts` (kèm `encodeURIComponent(id)` trong `pdf.ts`), và cấu hình `QueryCache`/`MutationCache` + không retry 4xx trong `app/providers.tsx` để dọn cache và redirect `/login` khi gặp `401 Unauthorized`.
- [x] **[P0-2 / Shelf Editor non-admin]** Chặn chọn chỉnh sửa khi `canEdit === false` trong `features/shelves/components/ShelfEditor.tsx` và chỉ kích hoạt `editingId` trong `features/shelves/components/ImageArea.tsx` khi có `draft`, khắc phục lỗi biến mất polygon và khóa tương tác toàn ảnh cho non-admin.
- [x] **[P0-3 / EditItemModal Strict Mode]** Thêm guard `!dialog.open` + cleanup `dialog.close()` trong `useEffect`, xử lý `Esc` qua `onCancel` (tránh Strict Mode cleanup đóng nhầm modal), truyền `isSaving`/`error` + `mutation.reset()` khi đóng, và chặn submit khi `name`/`shelfDigit` rỗng trong `features/shelves/components/EditItemModal.tsx`, `ShelfEditor.tsx`, `useShelfEditor.ts`.
- [x] **[P1-1 / Dashboard `@modal` & `DashboardShell`]** Xóa slot `@modal` (`(..)login`, `(..)register`, `default.tsx`) và `AuthModal.tsx` không còn phù hợp khi `/dashboard/*` đã có auth guard, gỡ prop `isModal` ở `LoginForm`/`RegisterForm`, và chuyển `DashboardShell.tsx` sang `useSelectedLayoutSegment() === null`.
- [x] **[P1-2 / Auth & Impersonate Cache Isolation]** Gọi `queryClient.clear()` khi đăng nhập/đăng ký (`LoginForm.tsx`, `RegisterForm.tsx`), và xóa `["users"]` + inactive cache kèm `resetQueries({ type: "active" })` khi impersonate/stop impersonating (`@user/page.tsx`, `@activity/page.tsx`).
- [x] **[P1-3 / Auth Error Handling & Logout Redirect]** Bọc `try/catch/finally` và reset `errorMessage` trong `LoginForm.tsx`/`RegisterForm.tsx`, chuyển `logout` sang `useMutation` có `cancelQueries()`, chống double-click, hiển thị lỗi cho cả `logout` lẫn `stopImpersonate`, và điều hướng `router.replace("/login")` sau khi đăng xuất (`@activity/page.tsx`).
- [x] **[P1-4 / PDF Editor Save Optimization & Race Condition]** Trong `features/pdf/hooks/usePdfEditor.ts`, `PdfViewer.tsx`, `PageImage.tsx`: chỉ gửi request cho các `runpodDetails` và `addedBoxes` thực sự thay đổi qua `Promise.all`, đồng thời khóa thao tác chỉnh sửa/vẽ box khi `isSaving === true` để chặn Race Condition ghi đè mất chỉnh sửa mới.
- [x] **[P1-5 / ShelfEditor Stale State & Hot Path Logs]** Bỏ `useState(initialItems)` trong `features/shelves/hooks/useShelfEditor.ts` (dùng trực tiếp dữ liệu TanStack Query + `setQueryData`), thêm `key={id}` cho `<ShelfEditor>` ở `app/dashboard/jobs/[id]/shelves/page.tsx`, và xóa sạch toàn bộ `console.log` hoạt động trong `MagnifierLens.tsx`, `useDragToScroll.ts`, `PageImage.tsx`, `useBoxInteraction.ts`.
- [x] **[P2-6 (một phần) / `Promise.allSettled`, `memo(BoxLayer)` & `MagnifierLens` size]** Chuyển `saveMutation` ở `usePdfEditor.ts` sang `Promise.allSettled(requests)` (chờ xong hết request song song trước khi invalidate), bọc `memo(BoxLayer)` trong `BoxLayer.tsx` để tránh re-render toàn bộ bounding box 60fps khi rê kính lúp, và cập nhật động `imageSize` trong `MagnifierLens.tsx` khi zoom/resize.
- [x] **[P2-1 / Error Boundaries, `(overview)` Route Group & Cấu trúc thư mục]** Thêm `app/error.tsx`, `app/global-error.tsx` (đã `import "./globals.css"`), `app/not-found.tsx`; gom Parallel Routes (`@activity`, `@admin`, `@user`) vào Route Group `app/dashboard/(overview)/` (bỏ toàn bộ `default.tsx` và `DashboardShell.tsx`); tách `components/` và `lib/` ra ngoài `app/`; chuẩn hóa private folder `_components/` cho các route con; chuyển API sang `features/pdf/api/pdf.ts` và `features/shelves/api/editor.ts` (0 Bidirectional Coupling, 0 deep import vượt barrel `index.ts`).
- [x] **[P2-2 / Password Validation & Atomic User Cache Sync]** Chặn mật khẩu chỉ gồm khoảng trắng trong `app/lib/schemas/user.schema.ts`, bỏ kiểm tra `.trim()` bất nhất ở `app/lib/api/users.ts`, và chuyển `invalidateQueries({ queryKey: ["users"] })` sang `onSettled` trong `UpdateUserForm.tsx`.
- [x] **[P2-3 / Delete 404 Refetch & Out-of-Range Pagination]** Gọi `removeQueries` trước khi điều hướng + invalidate chính xác danh sách/bộ đếm (`["jobs"]` exact, `["pdf", "list"|"recent"|"count"]`) ở `jobs/[id]/page.tsx` và `pdf/[id]/page.tsx`; tự kẹp `safePage` và đồng bộ `onPageChange(totalPages)` khi `page > totalPages` trong `app/components/Pagination.tsx`.
- [x] **[P2-4 / Upload PDF, Image Fallback & Canvas/SVG Edge Cases]** Kiểm tra `.pdf` khi kéo-thả & khóa controls khi uploading (`PdfUploader.tsx`), hiển thị lỗi `getPdfConfig` & thêm `noopener,noreferrer` (`pdf/page.tsx`), thêm fallback `onError` ở `PageImage.tsx`/`PageThumbnail.tsx`, thêm nút đóng cho toast `saveError` (`ShelfEditor.tsx`), chặn chia `0` (`geometry.ts`), thêm fallback cho `createBoxKey` (`details.ts`), thêm `onPointerCancel` + `touch-none` (`EditablePolygon.tsx`) và guard mảng rỗng (`StaticPolygon.tsx`).
- [x] **[P2-5 / DAL Runtime Check, `api-client.ts` & `config.ts`]** Kiểm tra kiểu runtime trong `lib/dal.ts`, xử lý `message: []` + thêm cờ `isRedirectingToLogin` chống gọi lặp `window.location.replace` trong `lib/api-client.ts`, và khôi phục `.trim()` ở `lib/config.ts`. *(Giữ `await verifySession()` tại `app/dashboard/layout.tsx` và `retry: false` tại `app/providers.tsx` là lựa chọn thực dụng phù hợp cho admin dashboard nội bộ.)*
- [x] **[P2-6 / PDF Editor `beforeunload`]** Lắng nghe sự kiện `beforeunload` kèm cleanup trong `features/pdf/hooks/usePdfEditor.ts` khi `hasUnsavedChanges === true`.
- [x] **[P3-1 / Typo CSS/UI & Empty State]** Sửa `items-eznd` → `items-end` (`app/dashboard/jobs/page.tsx`), `"Editingl"` → `"Editing"` (`ItemCard.tsx`), và tách empty state `query.trim() !== ""` vs `"No items yet."` (`InfoList.tsx`).
- [x] **[P3-1 / UX & State nhỏ ở Modal, Form & Thumbnail]** Bổ sung `removeMutation.error` và disable `Ban`/`Unban` khi pending (`@user/page.tsx`); disable `Cancel` và hỗ trợ phím `Esc` (`CreateUserForm.tsx`, `UpdateUserForm.tsx`); đưa `setIsDeleting(false)` vào `finally` + chặn `Esc` lúc đang xóa (`DeleteButton.tsx`); reset `name`/`renameMutation` khi mở `Rename` và disable `Cancel` (`ShelvesSection.tsx`); thêm `openInfo` reset lỗi và ẩn toast ngoài khi mở `EditItemModal` (`ShelfEditor.tsx`, `useShelfEditor.ts`); thay `hidden` bằng `opacity-0` + callback `ref` kiểm tra `img.complete` (`PageThumbnail.tsx`).
- [x] **[P3-2 / Dependencies thừa, ESLint Plugin Query & Dead Code]** Gỡ `sharp`, `@types/sharp`, `@tanstack/react-query-devtools` khỏi `package.json` (và `sharp: false` khỏi `pnpm-workspace.yaml`); bật `@tanstack/eslint-plugin-query` trong `eslint.config.mjs`; xóa dead code `getUser`/`setRole` (`lib/api/users.ts`) và `polygonToBBox` (`features/shelves/utils/geometry.ts`); đổi tên `ItemEditModal` → `EditItemModal` khớp tên file `EditItemModal.tsx`.

---

## Giải thích khái niệm & từ khóa quan trọng

* **Request Waterfall**: Hiện tượng các request mạng phải chờ nhau chạy tuần tự (ví dụ server đã kiểm tra session xong nhưng không truyền xuống, khiến client phải gửi lại request session rồi mới bật các query dữ liệu) làm tăng độ trễ tải trang.
* **Partial Prefetching**: Cơ chế của Next.js App Router cho phép tải trước phần khung chung và UI chờ (`loading.tsx`) của một Dynamic Route ngay khi link xuất hiện trong viewport, giúp chuyển trang phản hồi tức thì thay vì chờ server xử lý xong.
* **Redirect Loop**: Vòng lặp chuyển hướng vô hạn giữa hai route (ví dụ `/login` đẩy sang `/dashboard` vì thấy còn cookie cũ, còn `/dashboard` xác thực server thấy cookie hết hạn lại đẩy ngược về `/login`).
* **URL State (`searchParams`)**: Lưu trạng thái lọc, tìm kiếm, phân trang trên query string của URL (ví dụ `?page=2&status=DONE`) thay vì `useState` cục bộ, giúp giữ nguyên trạng thái khi F5, bấm Back hoặc chia sẻ link.
* **Top Layer & Focus Trap**: *Top Layer* là lớp hiển thị cao nhất do trình duyệt quản lý (khi dùng `<dialog>.showModal()`), luôn nổi trên mọi `z-index` và `overflow: hidden`; *Focus Trap* là hành vi giữ tiêu điểm bàn phím (phím `Tab`) bên trong modal thay vì nhảy ra nền phía sau.
* **`staleTime` & `queryOptions()`**: Trong TanStack Query, `staleTime` là khoảng thời gian (ms) dữ liệu trong cache được coi là còn "tươi" nên không tự refetch lại khi mount hoặc focus cửa sổ; `queryOptions()` là helper của v5 giúp gom chung `queryKey` và `queryFn` vào một định nghĩa tái sử dụng có kiểm tra kiểu chặt chẽ.
* **Partial Rendering**: Cơ chế của Next.js App Router chỉ render lại các route segment thay đổi khi chuyển trang client-side; các `layout.tsx` dùng chung phía trên được giữ nguyên và không chạy lại.
* **Streaming**: Cơ chế gửi từng phần giao diện từ server xuống trình duyệt ngay khi sẵn sàng thay vì chờ toàn bộ các lệnh `await` ở cấp layout hoàn tất.
* **Parallel Routes & Soft Navigation**: *Parallel Routes* cho phép render đồng thời nhiều slot (`@folder`) trong cùng layout; khi *Soft Navigation* (điều hướng client bằng `<Link>`), slot nào không khớp URL đích sẽ giữ nguyên trạng thái active cũ.
* **Stale State**: Trạng thái cục bộ (local state) đã lỗi thời so với nguồn dữ liệu thật (server hoặc TanStack Query cache).
* **N+1 Request & Partial Failure**: Gửi nhiều request riêng lẻ lần lượt cho từng phần tử thay vì chỉ gửi phần thay đổi; *Partial Failure* xảy ra khi một request giữa chừng thất bại khiến dữ liệu bị ghi nửa chừng, mất đồng bộ giữa client và server.
* **Race Condition**: Lỗi xảy ra khi hai thao tác bất đồng bộ diễn ra đan xen (ví dụ người dùng chỉnh sửa tiếp trong lúc request Save cũ đang chờ phản hồi) và kết quả trả về sau ghi đè làm mất thay đổi mới.
* **Hot Path**: Đoạn code thực thi liên tục với tần suất cao (như `mousemove`, `pointermove`), nơi log thừa hoặc re-render toàn cây component gây tụt FPS rõ rệt.
* **Bidirectional Coupling & Barrel File**: *Bidirectional Coupling* là phụ thuộc hai chiều giữa hai tầng/module (`app/` ↔ `features/`); *Barrel File* (`index.ts`) là điểm export công khai duy nhất của một module để ẩn cấu trúc nội bộ.
* **Accessibility (a11y)**: Mức độ hỗ trợ thao tác bàn phím và công cụ trợ năng (ví dụ phím `Esc`, `role="dialog"`, `aria-modal`, `aria-label`).
