# Code Review Report — `admin-fe`

- **Cập nhật lần cuối:** 2026-12-25
- **Trạng thái mã nguồn:** Nhánh `main` (commit `7f8db23` + working tree hiện tại: 32 file đã sửa & 3 file mới `app/{error,global-error,not-found}.tsx`)
- **Kiểm tra tĩnh:** `pnpm lint` (0 lỗi), `pnpm exec tsc --noEmit` (0 lỗi)
- **Nguyên tắc báo cáo:** Chỉ ghi nhận vấn đề, vị trí và tác động (Issues Only — không kèm giải pháp); phạm vi đánh giá bám sát quy mô một ứng dụng admin nội bộ trên Next.js 16 + React 19 + TanStack Query v5 + Better Auth.

---

## Tổng quan Checklist

| Nhóm | Đã xử lý (`[x]`) | Còn lại (`[ ]`) | Trọng tâm |
| :--- | :---: | :---: | :--- |
| **Resolved** | 19 | — | Đã xử lý toàn bộ P0, P1 & `[P2-2]`, `[P2-3]`, `[P2-4]`, phần lớn `[P2-5]`, Error/NotFound boundaries + CSS `global-error.tsx` |
| **P0 — Critical** | — | 0 | Đã xử lý hết (0 issue còn lại) |
| **P1 — High** | — | 0 | Đã xử lý hết (0 issue còn lại) |
| **P2 — Medium** | — | 3 | Cấu trúc Parallel Routes / thư mục pha trộn, `verifySession()` ở layout & `retry: false` toàn cục, thiếu `beforeunload` ở PDF Editor |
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
- [x] **[P1-1 / Dashboard `@modal` & `DashboardShell`]** Xóa slot `@modal` (`(..)login`, `(..)register`, `default.tsx`) và `AuthModal.tsx` không còn phù hợp khi `/dashboard/*` đã có auth guard, gỡ prop `isModal` ở `LoginForm`/`RegisterForm`, và chuyển `DashboardShell.tsx` sang `useSelectedLayoutSegment() === null`.
- [x] **[P1-2 / Auth & Impersonate Cache Isolation]** Gọi `queryClient.clear()` khi đăng nhập/đăng ký (`LoginForm.tsx`, `RegisterForm.tsx`), và xóa `["users"]` + inactive cache kèm `resetQueries({ type: "active" })` khi impersonate/stop impersonating (`@user/page.tsx`, `@activity/page.tsx`).
- [x] **[P1-3 / Auth Error Handling & Logout Redirect]** Bọc `try/catch/finally` và reset `errorMessage` trong `LoginForm.tsx`/`RegisterForm.tsx`, chuyển `logout` sang `useMutation` có `cancelQueries()`, chống double-click, hiển thị lỗi cho cả `logout` lẫn `stopImpersonate`, và điều hướng `router.replace("/login")` sau khi đăng xuất (`@activity/page.tsx`).
- [x] **[P1-4 / PDF Editor Save Optimization & Race Condition]** Trong `features/pdf/hooks/usePdfEditor.ts`, `PdfViewer.tsx`, `PageImage.tsx`: chỉ gửi request cho các `runpodDetails` và `addedBoxes` thực sự thay đổi qua `Promise.all`, đồng thời khóa thao tác chỉnh sửa/vẽ box khi `isSaving === true` để chặn Race Condition ghi đè mất chỉnh sửa mới.
- [x] **[P1-5 / ShelfEditor Stale State & Hot Path Logs]** Bỏ `useState(initialItems)` trong `features/shelves/hooks/useShelfEditor.ts` (dùng trực tiếp dữ liệu TanStack Query + `setQueryData`), thêm `key={id}` cho `<ShelfEditor>` ở `app/dashboard/jobs/[id]/shelves/page.tsx`, và xóa sạch toàn bộ `console.log` hoạt động trong `MagnifierLens.tsx`, `useDragToScroll.ts`, `PageImage.tsx`, `useBoxInteraction.ts`.
- [x] **[P2-6 (một phần) / `Promise.allSettled`, `memo(BoxLayer)` & `MagnifierLens` size]** Chuyển `saveMutation` ở `usePdfEditor.ts` sang `Promise.allSettled(requests)` (chờ xong hết request song song trước khi invalidate), bọc `memo(BoxLayer)` trong `BoxLayer.tsx` để tránh re-render toàn bộ bounding box 60fps khi rê kính lúp, và cập nhật động `imageSize` trong `MagnifierLens.tsx` khi zoom/resize.
- [x] **[P2-1 (một phần) / Error & NotFound Boundaries]** Thêm `app/error.tsx`, `app/global-error.tsx` (dùng đúng prop `retry` của Next.js 16.3+ và đã `import "./globals.css"`) và `app/not-found.tsx`.
- [x] **[P2-2 / Password Validation & Atomic User Cache Sync]** Chặn mật khẩu chỉ gồm khoảng trắng trong `app/lib/schemas/user.schema.ts`, bỏ kiểm tra `.trim()` bất nhất ở `app/lib/api/users.ts`, và chuyển `invalidateQueries({ queryKey: ["users"] })` sang `onSettled` trong `UpdateUserForm.tsx`.
- [x] **[P2-3 / Delete 404 Refetch & Out-of-Range Pagination]** Gọi `removeQueries` trước khi điều hướng + invalidate chính xác danh sách/bộ đếm (`["jobs"]` exact, `["pdf", "list"|"recent"|"count"]`) ở `jobs/[id]/page.tsx` và `pdf/[id]/page.tsx`; tự kẹp `safePage` và đồng bộ `onPageChange(totalPages)` khi `page > totalPages` trong `app/components/Pagination.tsx`.
- [x] **[P2-4 / Upload PDF, Image Fallback & Canvas/SVG Edge Cases]** Kiểm tra `.pdf` khi kéo-thả & khóa controls khi uploading (`PdfUploader.tsx`), hiển thị lỗi `getPdfConfig` & thêm `noopener,noreferrer` (`pdf/page.tsx`), thêm fallback `onError` ở `PageImage.tsx`/`PageThumbnail.tsx`, thêm nút đóng cho toast `saveError` (`ShelfEditor.tsx`), chặn chia `0` (`geometry.ts`), thêm fallback cho `createBoxKey` (`details.ts`), thêm `onPointerCancel` + `touch-none` (`EditablePolygon.tsx`) và guard mảng rỗng (`StaticPolygon.tsx`).
- [x] **[P2-5 (một phần) / DAL Runtime Check & `api-client.ts` Empty Array]** Bổ sung kiểm tra kiểu runtime cho `body.user?.id` / `body.session?.id` trong `app/lib/dal.ts` và kiểm tra `body.message.length > 0` trong `app/lib/api-client.ts`.

---

## P0 — Critical (Cần xử lý trước tiên)

*(Không còn issue P0 nào — toàn bộ mục P0 đã được xử lý.)*

---

## P1 — High (Ưu tiên cao)

*(Không còn issue P1 nào — các phần nhỏ còn sót của PDF Save & `MagnifierLens` đã chuyển sang `[P2-6]`.)*

---

## P2 — Medium (Ưu tiên trung bình)

- [ ] **[P2-1] Cấu trúc Parallel Routes / thư mục pha trộn & Bidirectional Coupling**
  - **Vị trí:** `app/dashboard/`, `app/components/`, `app/lib/`, `features/{pdf,shelves}/`
  - **Vấn đề & tác động:**
    - Các slot chỉ thuộc trang chủ `/dashboard` (`@activity`, `@admin`, `@user`) và `@sidebar` cố định đều đặt ở layout chung của `/dashboard/*`, tạo nhiều `default.tsx` thừa và buộc phải dùng `DashboardShell` để ẩn/hiện theo segment.
    - Pha trộn 3 kiểu tổ chức (`features/` ở root, `app/components/` + `app/lib/` không có tiền tố private `_`, và colocate lẻ trong từng route) dẫn đến **Bidirectional Coupling** giữa `app/lib/api/{jobs,pdf}.ts` và `features/{shelves,pdf}/` (đồng thời import xuyên sâu bỏ qua **Barrel File** `index.ts`).

- [ ] **[P2-5] `verifySession()` chặn streaming ở layout & `retry: false` toàn cục ở `Providers`**
  - **Vị trí:** `app/dashboard/layout.tsx:20`, `app/providers.tsx:11`, `app/lib/api-client.ts:3-11`
  - **Vấn đề & tác động:**
    - `await verifySession()` đặt trực tiếp ở top-level của `app/dashboard/layout.tsx` chặn chunk **Streaming** đầu tiên cho đến khi backend phản hồi `/api/auth/get-session`.
    - `app/providers.tsx` chuyển sang `retry: false` cho toàn bộ query (sau khi bỏ `ApiError`), nên các lỗi mạng thoáng qua hoặc lỗi server `5xx` cũng không còn được tự động retry.
    - `redirectToLogin()` trong `app/lib/api-client.ts` không có cờ chống gọi lặp, nên khi nhiều query trên cùng một trang đồng thời trả `401`, `window.location.replace("/login")` sẽ bị gọi nhiều lần liên tiếp.

- [ ] **[P2-6] Thiếu cảnh báo rời trang (`beforeunload`) khi PDF Editor còn thay đổi chưa lưu**
  - **Vị trí:** `features/pdf/hooks/usePdfEditor.ts`
  - **Vấn đề & tác động:**
    - Chưa lắng nghe sự kiện `beforeunload` khi `hasUnsavedChanges === true`, nên nếu người dùng lỡ reload hoặc đóng tab khi chưa bấm Save thì toàn bộ thay đổi trong `draft` sẽ bị mất mà không có cảnh báo.

---

## P3 — Low (Dọn dẹp & Coding Convention)

- [ ] **[P3-1] Lỗi chính tả CSS/UI và empty state gây hiểu nhầm**
  - **Vị trí:** `app/dashboard/jobs/page.tsx:53` (`items-eznd`), `features/shelves/components/ItemCard.tsx:44` (`"Editingl"`), `features/shelves/components/InfoList.tsx:62-66` (khi danh sách rỗng ban đầu vẫn hiện `No product match ""`).

- [ ] **[P3-2] Lỗi UX nhỏ & Accessibility ở Modal, Form và Controls**
  - **Vị trí:** `app/dashboard/@user/page.tsx`, `app/components/DeleteButton.tsx`, `app/components/users/{CreateUserForm,UpdateUserForm}.tsx`, `app/dashboard/jobs/[id]/ShelvesSection.tsx`
  - **Vấn đề & tác động:**
    - `@user/page.tsx`: `actionError` bỏ sót `removeMutation.error`; nút `Ban`/`Unban` không disable khi `isPending`.
    - `CreateUserForm`/`UpdateUserForm`: nút `Cancel` không disable khi `isPending`; `DeleteButton` đặt `setIsDeleting(false)` ngoài `finally` và cho phép `Esc` đóng dialog khi đang xóa; `ShelfRow` không reset `name` khi bấm `Rename` và không hỗ trợ `Enter`/`Esc`.
    - `StaticPolygon.tsx:34` và `ItemCard.tsx:27` vẫn gắn `cursor-pointer` khi `canEdit === false` dù thao tác click đã bị vô hiệu hóa ở chế độ chỉ xem.
    - `PdfUploader.tsx:102` dùng `index` trong `key` của danh sách có thao tác xóa phần tử ở giữa; `PageThumbnail.tsx:30-31` vẫn gắn `hidden` (`display: none`) khi `isLoading` (có rủi ro kẹt skeleton nếu ảnh đã nằm sẵn trong cache trình duyệt trước lúc gắn `onLoad`); `ShelfEditor.tsx` và `EditItemModal.tsx` dùng chung 1 `mutation` nên lỗi lưu info hiển thị trùng cả trong modal lẫn toast sau backdrop.
    - Modal dùng song song 2 cơ chế không đồng nhất: `<dialog>` native (`DeleteButton`, `EditItemModal`) và `<div>` overlay tự dựng thiếu **Accessibility** (`role="dialog"`, `aria-modal`, phím `Esc`) ở `CreateUserForm`, `UpdateUserForm`.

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
    - Trộn 3 kiểu form submit event (`React.SubmitEvent`, `React.FormEvent`, `FormEvent`); lặp định nghĩa `Point` (`pdf.ts` vs `shelf.ts`), `User`, `formatTotalPages`, chuỗi `toLocaleString("en-GB")` và lặp khối `try/catch/finally` ở `LoginForm.tsx` (`handleSubmit` / `handleGuestLogin`); hardcode TanStack Query keys rải rác.
    - `app/lib/config.ts` bỏ `.trim()` và bỏ xóa dấu `/` dư ở cuối `NEXT_PUBLIC_API_URL` (có thể tạo URL chứa `//` nếu `.env` có trailing slash).
    - `/* eslint-disable @next/next/no-img-element */` tắt toàn file ở 3 file không ghi lý do; comment trộn ngôn ngữ; trang `/login` và `/register` lặp nguyên khối layout wrapper, chưa có `metadata` cho các trang con.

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
