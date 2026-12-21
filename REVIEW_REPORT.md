# Code Review Report — `admin-fe`

- **Ngày thực hiện:** 2026-12-21
- **Phạm vi:** Toàn bộ mã nguồn và cấu hình dự án `admin-fe` (`app/`, `features/`, `next.config.ts`, `package.json`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `pnpm-workspace.yaml`, `.env`, `.gitignore`)
- **Chế độ review:** Read-only (không chỉnh sửa mã nguồn hay cấu hình; chỉ tạo duy nhất file `REVIEW_REPORT.md`)

---

## 1. Executive Summary

Dự án `admin-fe` là ứng dụng quản trị xây dựng trên **Next.js 16.3.8** (App Router), **React 19.2.8**, **TypeScript 5 (strict)**, **TanStack Query v5**, **Better Auth** và **Tailwind CSS v4**, phục vụ quản lý người dùng, jobs/shelf polygon editor và PDF conversion/bounding-box annotation.

Về mặt biên dịch và chuẩn kiểu tĩnh, dự án đạt kết quả rất sạch: `tsc --noEmit`, `eslint` và Next.js MCP `get_compilation_issues` / `compile_route` cho toàn bộ các route đều trả về **0 lỗi**. Cấu trúc thư mục theo hướng feature-based (`features/pdf`, `features/shelves`) rõ ràng, dễ theo dõi.

Tuy nhiên, quá trình review toàn diện mã nguồn phát hiện **3 vấn đề Critical**, **14 Warning** và **10 Suggestion** cần xử lý trước khi đưa lên môi trường production:

1. **Bảo mật nghiêm trọng:** Route Handler `app/api/images/[imageName]/route.ts` tồn tại lỗ hổng **Path Traversal**, không kiểm tra xác thực và chạy `sharp().avif()` trực tiếp theo request (nguy cơ đọc file ảnh ngoài thư mục cho phép và CPU DoS).
2. **Bảo vệ truy cập & phiên đăng nhập:** Toàn bộ `/dashboard/*` chưa có cơ chế route protection (`proxy.ts` hoặc kiểm tra session trên server), các trang con bắn API trực tiếp khi chưa đăng nhập, và cache TanStack Query không được xóa khi đăng nhập/chuyển tài khoản/impersonate.
3. **Lỗi chức năng & runtime:** Trên `ShelfEditor`, người dùng không phải admin (`canEdit = false`) khi click vào một kệ sẽ làm biến mất polygon đó và khóa tương tác toàn ảnh; `EditItemModal` gọi `dialog.showModal()` không có guard/cleanup gây crash `InvalidStateError` trong React 19 Strict Mode; `DashboardLayout` dùng `pathname === "/dashboard"` khiến nền dashboard biến mất khi mở modal đăng nhập/đăng ký.
4. **Kiến trúc Next.js 16 & hiệu năng:** 100% các trang tính năng đang là `"use client"`, thiếu toàn bộ `error.tsx`/`global-error.tsx`/`not-found.tsx`/`loading.tsx`, `usePdfEditor` lưu thay đổi bằng vòng lặp tuần tự N+1 request (không nguyên tử), và còn nhiều `console.log` trong các event handler tần suất cao (`pointermove`/`mousemove`).

**Đánh giá tổng thể:** **Chưa sẵn sàng cho Production (Not Production-Ready)** cho đến khi khắc phục tối thiểu các mục **Critical** và nhóm **Warning** ưu tiên cao về auth, data integrity và error boundaries.

---

## 2. Review Environment & Tools

### Thông tin stack & cấu hình thực tế
- **Next.js:** `16.3.8` (đã xác minh từ `node_modules/next/package.json` và đối chiếu tài liệu trong `node_modules/next/dist/docs/`)
- **React / React DOM:** `19.2.8`
- **TypeScript:** `^5` (`strict: true`)
- **TanStack Query:** `^5.104.1` (`@tanstack/react-query`, `@tanstack/react-query-devtools`, `@tanstack/eslint-plugin-query`)
- **Auth / Validation / Image:** `better-auth` `^1.7.7`, `zod` `^4.6.6`, `sharp` `^0.35.5` (đã xác minh `sharp` tải được native libvips `8.18.7` dù `pnpm-workspace.yaml` đặt `sharp: false`)
- **Package Manager:** `pnpm@12.6.0`

### Kết quả Next.js MCP DevTools (`next-devtools`)
Next.js Dev Server đang chạy trên `http://localhost:3000` (xác nhận qua `get_project_metadata`: `projectPath = /home/hoang-fedora/anlab/management-prj/admin-fe`).

| MCP Tool | Phạm vi / Tham số | Kết quả thực tế |
|---|---|---|
| `nextjs_index` | Auto-discovery | Thành công — tìm thấy 1 server trên port `3000` (9 tools) |
| `get_project_metadata` | `port: 3000` | `projectPath`: `/home/hoang-fedora/anlab/management-prj/admin-fe`, `devServerUrl`: `http://localhost:3000` |
| `get_routes` | `port: 3000` | Phát hiện 18 App Router entry points (gồm `/`, `/login`, `/register`, `/dashboard` + 4 parallel slots, `/dashboard/(..)login`, `/dashboard/(..)register`, `/dashboard/jobs`, `/dashboard/jobs/[id]`, `/dashboard/jobs/[id]/shelves`, `/dashboard/pdf`, `/dashboard/pdf/[id]`, `/dashboard/products`, `/api/images/[imageName]`, `/favicon.ico`) |
| `get_compilation_issues` | `port: 3000` | `{"issues": []}` — 0 lỗi biên dịch toàn đồ thị module |
| `compile_route` | 13 route chính: `/`, `/login`, `/register`, `/dashboard`, `/dashboard/(..)login`, `/dashboard/(..)register`, `/dashboard/jobs`, `/dashboard/jobs/[id]`, `/dashboard/jobs/[id]/shelves`, `/dashboard/pdf`, `/dashboard/pdf/[id]`, `/dashboard/products`, `/api/images/[imageName]` | Tất cả 13/13 route trả về `issues: []` |
| `get_errors` | Trước và sau khi `compile_route` | `{"configErrors": [], "sessionErrors": []}` (lưu ý: `sessionErrors` chỉ phản ánh lỗi từ các phiên trình duyệt đang mở, không thay thế kiểm thử E2E toàn bộ luồng) |

### Tài liệu Next.js 16.3.8 đã đối chiếu (`node_modules/next/dist/docs/`)
- `01-app/01-getting-started/05-server-and-client-components.md`
- `01-app/01-getting-started/06-fetching-data.md`
- `01-app/01-getting-started/08-caching.md`
- `01-app/01-getting-started/09-revalidating.md`
- `01-app/01-getting-started/10-error-handling.md`
- `01-app/01-getting-started/15-route-handlers.md`
- `01-app/02-guides/authentication.md`
- `01-app/02-guides/data-security.md`
- `01-app/02-guides/production-checklist.md`
- `01-app/02-guides/client-side-data-fetching/index.md`
- `01-app/02-guides/client-side-data-fetching/tanstack-query.md`

---

## 3. Static Analysis Results

| Lệnh kiểm tra | Exit Code | Kết quả thực tế | Ghi chú |
|---|---:|---|---|
| `pnpm exec tsc --noEmit --incremental false` | `0` | Không có lỗi/cảnh báo | Đã kiểm tra full type-check không dùng cache `.tsbuildinfo` |
| `pnpm lint` (`eslint`) | `0` | Không có lỗi/cảnh báo | `eslint.config.mjs` dùng `eslint-config-next/core-web-vitals` và `eslint-config-next/typescript`, nhưng **chưa bật** `@tanstack/eslint-plugin-query` dù đã cài trong `devDependencies` |
| Kiểm tra test suite (`vitest`) | N/A | **0 file test** trong repo | `package.json` có script `"test": "vitest run"` và `vitest`, nhưng không có file `*.test.*` / `*.spec.*` |
| Quét `any` / `@ts-ignore` / `@ts-expect-error` | `0` | **0 kết quả** trong `app/` và `features/` | Tuân thủ tốt strict TypeScript |
| Quét `console.*` trong `app/` và `features/` | `0` | 8 lời gọi đang hoạt động (7 `console.log` debug, 1 `console.error`) | Nhiều `console.log` nằm trong `pointermove`/`mousemove` |

---

## 4. Findings Summary

| Mức độ | Số lượng | Tóm tắt trọng tâm |
|---|---:|---|
| **Critical** | **3** | Path Traversal tại `/api/images/[imageName]`; thiếu route protection toàn `/dashboard/*`; lỗi biến mất polygon & khóa tương tác của non-admin trên `ShelfEditor` |
| **Warning** | **14** | Crash `EditItemModal` trong React 19 Strict Mode; `DashboardLayout` trắng nền khi mở modal auth; rò rỉ cache TanStack Query khi đổi user; kẹt loading khi lỗi mạng ở auth forms; N+1 sequential non-atomic save & race condition trên `usePdfEditor`; stale state trên `useShelfEditor`; thiếu toàn bộ Error/Loading/NotFound boundaries; thiếu `encodeURIComponent` trong `pdf.ts`; bug password toàn khoảng trắng & non-atomic update user; thiếu kiểm tra file type khi drag-drop PDF & `window.open` thiếu `noopener`; `console.log` spam & re-render 60fps ở `MagnifierLens`; 404 refetch sau khi xóa & out-of-range pagination; lỗi chia `0` / `crypto.randomUUID()` / thiếu `onPointerCancel` + `touch-none` trên canvas/SVG; thiếu security headers & banner lỗi không đóng được |
| **Suggestion** | **10** | Typo CSS/UI (`items-eznd`, `Editingl`, empty state); responsive layout; accessibility (modal, keyboard, aria-label); tối ưu `QueryClient` & bật ESLint plugin query; tối ưu thống kê ở `AdminSlot`; xử lý `onError`/cache ảnh ở `PageImage`/`PageThumbnail`; đồng bộ state & phím tắt `ShelvesSection` + disable nút khi pending; dọn dead code & config thừa; chuẩn hóa API client/error handling; bổ sung page-level `metadata` |
| **Tổng cộng** | **27** | **3 Critical · 14 Warning · 10 Suggestion** |

---

## 5. Detailed Findings

### Critical

#### [C-01] Lỗ hổng Path Traversal, thiếu xác thực và rủi ro CPU DoS tại `/api/images/[imageName]`
- **Vị trí:** `app/api/images/[imageName]/route.ts:5-30`
- **Mô tả & bằng chứng:**
  ```ts
  const { imageName } = await params;
  const imagePath = path.join(process.cwd(), "public", "images", imageName);
  await fs.access(imagePath);
  const image = await sharp(imagePath).resize({ width: 1200 }).avif({ quality: 50 }).toBuffer();
  ```
  1. `imageName` lấy trực tiếp từ dynamic route param rồi nối vào `path.join(...)` mà không chuẩn hóa (`path.basename` / `path.resolve`), không kiểm tra đường dẫn kết quả có nằm trong `public/images`, và không kiểm tra whitelist ký tự/đuôi file.
  2. Route Handler không có kiểm tra authentication/session.
  3. Mọi request đều chạy `sharp(...).avif()` trực tiếp (tác vụ nén AVIF rất tốn CPU) mà không có rate limiting hay server-side caching; kẻ tấn công có thể gọi lặp lại với query string ngẫu nhiên (`?t=1`, `?t=2`) để bypass cache CDN/browser và làm cạn kiệt CPU server.
  4. Khối `catch` (dòng 27-30) trả về HTTP `404` cho mọi loại lỗi, che giấu lỗi hệ thống (500).
- **Vì sao chưa ổn:**
  Nếu client gửi URL-encoded traversal (ví dụ `/api/images/..%2F..%2F...`), `params` sau khi decode chứa `../`, cho phép thoát khỏi `public/images/`. Kẻ tấn công có thể đọc bất kỳ file ảnh nào trên filesystem mà tiến trình Node.js có quyền đọc (và dùng phản hồi/thời gian để thăm dò sự tồn tại tệp), đồng thời có thể gây cạn CPU qua nén AVIF không giới hạn.
- **Tài liệu Next.js liên quan:** `node_modules/next/dist/docs/01-app/02-guides/data-security.md` (mục *Auditing*: `/[param]/` là untrusted user input cần validate chặt; `route.ts` có quyền hạn lớn cần audit kỹ) và `01-getting-started/15-route-handlers.md`.
- **Hướng khắc phục cụ thể:**
  1. Kiểm tra xác thực session (hoặc signed URL) trước khi xử lý.
  2. Validate `imageName` bằng allowlist regex (ví dụ `/^[a-zA-Z0-9._-]+$/`, cấm `..`, `/`, `\`) kết hợp kiểm tra biên thư mục:
     ```ts
     const imagesDir = path.resolve(process.cwd(), "public", "images");
     const resolvedPath = path.resolve(imagesDir, imageName);
     if (!resolvedPath.startsWith(imagesDir + path.sep)) {
       return new Response("Invalid image name", { status: 400 });
     }
     ```
  3. Kiểm tra extension ảnh hợp lệ (`.jpg`, `.jpeg`, `.png`, `.webp`), phân tách mã lỗi `ENOENT` -> `404` và lỗi xử lý ảnh -> `500`, cân nhắc dùng `next/image` hoặc cache output trên đĩa/CDN thay vì nén AVIF lại mỗi request.

---

#### [C-02] Thiếu hoàn toàn cơ chế bảo vệ route (Route Protection / Auth Guard) cho `/dashboard/*`
- **Vị trí:**
  - Thiếu `proxy.ts` tại thư mục root
  - `app/dashboard/layout.tsx:15-53`
  - `app/dashboard/jobs/page.tsx:19-26`, `app/dashboard/jobs/[id]/page.tsx:22-30`, `app/dashboard/jobs/[id]/shelves/page.tsx:15-18`, `app/dashboard/pdf/page.tsx:35-57`, `app/dashboard/pdf/[id]/page.tsx:24-49`, `app/dashboard/products/page.tsx:14-22`
- **Mô tả & bằng chứng:**
  - Dự án không có `proxy.ts` (Next.js 16 convention) và cũng không kiểm tra session ở Server Component layout/page.
  - Trên `/dashboard`, 3 slot `@activity`, `@admin`, `@user` có dùng `enabled: !!session` hoặc `enabled: isAdmin`, nhưng toàn bộ các trang con (`/dashboard/jobs`, `/dashboard/jobs/[id]`, `/dashboard/jobs/[id]/shelves`, `/dashboard/pdf`, `/dashboard/pdf/[id]`, `/dashboard/products`) đều gọi `useQuery` không điều kiện và vẫn render đầy đủ UI (bao gồm cả form tạo job ở `JobsPage`).
  - Việc phân quyền admin (`session?.user?.role === "admin"`) hiện chỉ ẩn/hiện nút bấm phía client (`UserSlot`, `JobDetailPage`, `JobShelvesPage`). Việc backend có enforce authentication + RBAC cho mọi endpoint `/jobs`, `/pdf`, `/products`, `/admin/*` hay không nằm ngoài repo này (**Needs verification**).
- **Vì sao chưa ổn:**
  Người dùng chưa đăng nhập khi mở trực tiếp `/dashboard/jobs` hoặc `/dashboard/pdf` không bị điều hướng về `/login`, thấy giao diện nửa vời kèm thông báo lỗi thô (`Could not load jobs: 401`), và phát sinh các API call không cần thiết (kể cả polling nếu có data cũ). Về kiến trúc bảo mật, bảo vệ tuyến quản trị cần kiểm soát tập trung thay vì rải rác từng component.
- **Tài liệu Next.js liên quan:** `node_modules/next/dist/docs/01-app/02-guides/authentication.md` (mục *Authorization* & *Session Management*) và `01-app/02-guides/data-security.md` (Zero Trust & Data Access Layer).
- **Hướng khắc phục cụ thể:**
  1. Thêm `proxy.ts` ở root để thực hiện optimistic session cookie check và redirect request chưa có session cookie từ `/dashboard/:path*` về `/login`.
  2. Xác thực lại session trên Server Component (hoặc trong Data Access Layer ở `app/dashboard/layout.tsx` chuyển về Server Component) bằng cách forward cookie tới backend auth session endpoint; nếu không hợp lệ thì gọi `redirect("/login")`.
  3. Ở tầng client, bổ sung xử lý `401 Unauthorized` tập trung (ví dụ redirect `/login` và `queryClient.clear()`) và **xác minh phía backend** đảm bảo mọi API mutation/admin đều kiểm tra session + role độc lập.

---

#### [C-03] Lỗi chức năng cốt lõi trên Shelf Editor cho non-admin (`canEdit = false`): Polygon biến mất và khóa tương tác toàn ảnh
- **Vị trí:**
  - `features/shelves/components/ShelfEditor.tsx:39`
  - `features/shelves/components/ImageArea.tsx:64-125`
  - `features/shelves/components/InfoList.tsx:36-60`
- **Mô tả & bằng chứng:**
  - Trong `ShelfEditor.tsx:39`, khi `canEdit === false`, `draft` được ép thành `null`:
    ```tsx
    draft={canEdit ? editor.draft : null}
    ```
  - Tuy nhiên `onSelect={editor.handleSelect}` vẫn hoạt động bình thường trên cả `StaticPolygon` và `ItemCard`. Khi non-admin click vào một mục:
    1. `selectedId` được đặt thành `item.id`.
    2. Trong `ImageArea.tsx:64-66`, `unselectedItems` lọc bỏ `item.id === selectedId`.
    3. Tất cả polygon còn lại bị `getPolygonState` trả về `"dimmed"` -> `opacity={0.1}` và `pointerEvents="none"` (`ImageArea.tsx:97-98`).
    4. Trong `ImageArea.tsx:114`, `EditablePolygon` chỉ render khi `selectedItem && draft`, mà `draft === null` nên **không render gì cả**.
    5. Trong `InfoList.tsx:44`, `EditToolbar` (chứa nút Cancel) chỉ hiển thị khi `selectedId && canEdit`, nên non-admin không có nút thoát chọn trực quan.
- **Vì sao chưa ổn:**
  Với người dùng thường (không phải admin), chỉ cần click vào 1 kệ trên ảnh để xem chi tiết là polygon của kệ đó **biến mất hoàn toàn**, đồng thời toàn bộ ảnh bị làm mờ và không click được sang kệ khác.
- **Hướng khắc phục cụ thể:**
  - Tách rõ 2 chế độ:
    - Khi `canEdit === false`, vẫn render `selectedItem` bằng `StaticPolygon` ở trạng thái highlight (`isSelected` hoặc `isMatched`) thay vì ẩn khỏi `unselectedItems`, hoặc cho phép click nền ảnh / bấm lại mục để bỏ chọn mà không vô hiệu hóa `pointerEvents` của các polygon khác.
    - Đồng bộ điều kiện `isEditingPolygon = canEdit && Boolean(selectedId && draft)` giữa `ShelfEditor`, `ImageArea` và `InfoList`.

---

### Warning

#### [W-01] `EditItemModal` gọi `dialog.showModal()` trong `useEffect` không guard/cleanup gây crash trong React 19 Strict Mode
- **Vị trí:** `features/shelves/components/EditItemModal.tsx:21-23, 33-38, 63-72`
- **Mô tả & bằng chứng:**
  ```tsx
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  ```
  Ngoài ra, modal không nhận `isSaving` hay `error` từ `ShelfEditor`, nút `Save`/`Cancel` không bị vô hiệu hóa khi đang gửi request, và form không kiểm tra `name`/`shelfDigit` rỗng trước khi gọi `onSave`.
- **Vì sao chưa ổn:**
  Next.js App Router bật React Strict Mode mặc định ở môi trường dev. React 19 chạy `effect -> cleanup -> effect` khi mount: lần 1 mở `<dialog>` (`open = true`), không có cleanup đóng lại, lần 2 gọi tiếp `showModal()` ném `DOMException: InvalidStateError: The element already has an 'open' attribute`. Do dự án chưa có `error.tsx`, lỗi này làm sập toàn bộ trang Shelf Editor khi phát triển/test.
- **Hướng khắc phục cụ thể:**
  ```tsx
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  ```
  Đồng thời truyền `isSaving` và `error` xuống `EditItemModal`, disable nút `Save`/`Cancel` và chặn đóng dialog khi `isSaving === true`, bổ sung validation không cho lưu tên/số kệ rỗng.

---

#### [W-02] Mở modal `/login` hoặc `/register` từ Dashboard làm trắng toàn bộ nền và mất state cục bộ
- **Vị trí:** `app/dashboard/layout.tsx:24, 33-47`, `app/dashboard/@modal/(..)login/page.tsx:1-10`, `app/dashboard/@modal/(..)register/page.tsx:1-10`
- **Mô tả & bằng chứng:**
  `DashboardLayout` quyết định hiển thị 3 slot chính (`activity`, `user`, `admin`) dựa trên:
  ```tsx
  const pathname = usePathname();
  const isDashboardHome = pathname === "/dashboard";
  ```
  Khi người dùng đang ở `/dashboard` và click `<Link href="/login">`, Next.js chặn tuyến qua intercepting route `@modal/(..)login`, làm `pathname` đổi thành `"/login"`. Khi đó `isDashboardHome` trở thành `false`, `DashboardLayout` unmount `{activity}`, `{user}`, `{admin}` và render `{children}` (`app/dashboard/page.tsx`, vốn `return null`).
- **Vì sao chưa ổn:**
  Thay vì hiển thị popup đè lên dashboard, toàn bộ nền phía sau modal biến thành khoảng trắng trống rỗng; khi đóng modal, các slot phải mount lại từ đầu và mất hết state cục bộ (ví dụ trang hiện tại `page` ở `UserSlot`).
- **Tài liệu Next.js liên quan:** Parallel & Intercepting Routes (`useSelectedLayoutSegment()` theo dõi segment của slot `children` thay vì toàn bộ URL `pathname`).
- **Hướng khắc phục cụ thể:**
  Dùng `useSelectedLayoutSegment()` (trả về `null` khi `children` vẫn đang ở `/dashboard` kể cả khi `@modal` đang intercept `/login` hoặc `/register`, và trả về `"jobs"`, `"pdf"`, `"products"` ở các trang con) thay vì so sánh `pathname === "/dashboard"`.

---

#### [W-03] Rò rỉ / Stale TanStack Query cache khi đăng nhập, đăng ký hoặc impersonate
- **Vị trí:**
  - `app/components/auth/LoginForm.tsx:18-55`
  - `app/components/auth/RegisterForm.tsx:38-49`
  - `app/dashboard/@user/page.tsx:48-54`
  - `app/dashboard/@activity/page.tsx:29-35`
- **Mô tả & bằng chứng:**
  - `LoginForm` và `RegisterForm` sau khi `signIn` / `signUp` thành công chỉ gọi `router.back()` hoặc `router.push("/dashboard")`, **không** gọi `queryClient.clear()` hay `invalidateQueries()`.
  - `impersonateMutation` (`UserSlot.tsx:52`) và `stopImpersonateMutation` (`ActivitySlot.tsx:33`) chỉ gọi `queryClient.invalidateQueries()` thay vì `queryClient.clear()`.
- **Vì sao chưa ổn:**
  1. Nếu người dùng đăng nhập dưới dạng Guest (anonymous) rồi mở modal đăng nhập sang tài khoản khác (hoặc Admin), cache TanStack Query vẫn giữ nguyên dữ liệu của phiên trước đó cho tới khi refetch xong.
  2. Khi Admin impersonate sang User thường, `queryClient.invalidateQueries()` không xóa dữ liệu `["users", page]` đã nằm trong memory cache (vì `UserSlot` chuyển sang `enabled: false` khi `isAdmin` đổi sang `false`), khiến danh sách user nhạy cảm vẫn tồn tại trong cache trình duyệt tới hết `gcTime`.
- **Hướng khắc phục cụ thể:**
  Gọi `queryClient.clear()` (và `router.refresh()` nếu sau này có Server Components) ngay khi chuyển đổi danh tính người dùng: sau `signIn`, `signUp`, `signOut`, `impersonateUser`, và `stopImpersonateUser`.

---

#### [W-04] Thiếu xử lý exception (`try/catch/finally`) và trạng thái lỗi trong luồng xác thực
- **Vị trí:**
  - `app/components/auth/LoginForm.tsx:33-55`
  - `app/components/auth/RegisterForm.tsx:38-49`
  - `app/dashboard/@activity/page.tsx:24-35, 63-78`
- **Mô tả & bằng chứng:**
  - `LoginForm.tsx`: `await authClient.signIn.username(result.data)` và `await authClient.signIn.anonymous()` không bọc `try/catch/finally`; đồng thời `handleGuestLogin` (dòng 44) không xóa `errorMessage` cũ trước khi gọi API.
  - `RegisterForm.tsx`: `await authClient.signUp.email(result.data)` tương tự không có `try/catch/finally`.
  - `ActivitySlot.tsx`: `handleLogout` không có `try/catch`, không có trạng thái `isSigningOut` (có thể click nhiều lần), và `stopImpersonateMutation.error` hoàn toàn không được hiển thị ra UI.
- **Vì sao chưa ổn:**
  Nếu backend không truy cập được hoặc gặp lỗi mạng/CORS khiến `fetch` reject (thay vì trả `{ error }`), `setIsLoading(false)` sẽ không bao giờ chạy -> form bị khóa vĩnh viễn ở trạng thái `"Signing in…"` / `"Creating account…"` cho đến khi F5 trang.
- **Hướng khắc phục cụ thể:**
  Bọc toàn bộ lời gọi auth trong `try { ... } catch (err) { setErrorMessage(...); } finally { setIsLoading(false); }`; reset `errorMessage` ở đầu `handleGuestLogin`; dùng `useMutation` cho `handleLogout` và hiển thị lỗi của cả `signOut` lẫn `stopImpersonateMutation`.

---

#### [W-05] `usePdfEditor` lưu thay đổi bằng N+1 sequential request không nguyên tử, có race condition mất dữ liệu khi đang lưu và thiếu cảnh báo rời trang
- **Vị trí:** `features/pdf/hooks/usePdfEditor.ts:141-170`, `features/pdf/components/PdfViewer.tsx:72-97`
- **Mô tả & bằng chứng:**
  ```ts
  const runpodDetails = draft.filter((detail) => !detail.isAdded);
  for (const detail of runpodDetails) {
    await updatePdfDetail(conversionId, detail.outputKey, detail.boxes);
  }
  const addedBoxes = draft.filter((detail) => detail.isAdded);
  await saveAddedBoxes(conversionId, addedBoxes);
  ```
  1. **N+1 waterfall:** Dù người dùng chỉ sửa 1 box (hoặc chỉ thêm 1 box mới), `saveMutation` vẫn bắn tuần tự `PATCH /pdf/:id/details/:outputKey` cho **tất cả** `runpodDetails` trong `draft`, kể cả những mục không hề thay đổi.
  2. **Lưu không nguyên tử (Partial failure):** Nếu request thứ 5/20 lỗi, 4 mục đầu đã lưu trên server trong khi `draft` vẫn giữ nguyên và lần retry sau lại gửi toàn bộ.
  3. **Race condition mất chỉnh sửa:** Trong lúc `saveMutation.isPending === true`, `PageImage`/`BoxLayer` vẫn cho phép kéo/thêm/xóa box (chỉ nút Save/Cancel ở `SaveBar` bị disable). Khi `saveMutation` hoàn tất, `onSuccess` gọi `setDraft(null)` và **xóa sạch mọi chỉnh sửa mới** người dùng vừa thao tác trong lúc đang chờ server!
  4. **Mất dữ liệu khi điều hướng:** Không có sự kiện `beforeunload` hay xác nhận khi người dùng rời trang trong lúc `hasUnsavedChanges === true`.
- **Hướng khắc phục cụ thể:**
  1. Chỉ gửi `updatePdfDetail` cho các `outputKey` thực sự bị thay đổi (diff `draft` với `baseDetails` hoặc track `dirtyKeys: Set<string>`), chỉ gọi `saveAddedBoxes` khi danh sách `addedBoxes` có thay đổi, và cân nhắc gửi song song có kiểm soát (`Promise.allSettled`) hoặc gộp thành 1 endpoint batch trên backend.
  2. Truyền `editable={canEditBoxes && !editor.isSaving}` xuống `BoxLayer` (và khóa chế độ draw khi `isSaving`), hoặc chụp snapshot `draft` gửi đi và chỉ clear `draft` nếu không có chỉnh sửa mới hơn.
  3. Thêm `beforeunload` listener khi `hasUnsavedChanges` là `true`.

---

#### [W-06] `useShelfEditor` tách prop `initialItems` vào `useState` một lần duy nhất gây lệch dữ liệu sau refetch
- **Vị trí:** `features/shelves/hooks/useShelfEditor.ts:10, 20-31`
- **Mô tả & bằng chứng:**
  ```ts
  const [items, setItems] = useState<ShelfItem[]>(initialItems);
  ```
  Trong `onSuccess` (dòng 29), hook gọi `queryClient.invalidateQueries({ queryKey: ["jobs", jobId, "editor"] })` làm `JobShelvesPage` refetch và truyền `initialItems` mới xuống `ShelfEditor`, nhưng `useShelfEditor` không bao giờ cập nhật `items` từ `initialItems` (và cũng không reset nếu `jobId` thay đổi mà component không unmount).
- **Vì sao chưa ổn:**
  Tạo ra 2 nguồn chân lý (source of truth) giữa TanStack Query cache và local state `items`. Nếu dữ liệu thay đổi từ tab/user khác hoặc sau background refetch on window focus, màn hình Shelf Editor vẫn hiển thị dữ liệu cũ.
- **Hướng khắc phục cụ thể:**
  Sử dụng trực tiếp `initialItems` từ TanStack Query làm nguồn chân lý duy nhất (không nhân bản vào `useState`), cập nhật cache bằng `queryClient.setQueryData(["jobs", jobId, "editor"], ...)` trong `onSuccess` (hoặc optimistic update), và thêm `key={id}` lên `<ShelfEditor>` tại `JobShelvesPage`.

---

#### [W-07] Thiếu hoàn toàn Error Boundaries / Loading UI của App Router và 100% các trang dashboard là Client Component
- **Vị trí:** Toàn bộ `app/` (không tồn tại `error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx`); mọi page trong `app/dashboard/` đều khai báo `"use client"`.
- **Mô tả & bằng chứng:**
  - Không có `app/global-error.tsx`, `app/error.tsx`, `app/dashboard/error.tsx`, `app/not-found.tsx`, hay bất kỳ `loading.tsx` nào.
  - Toàn bộ `app/dashboard/layout.tsx`, `@activity`, `@admin`, `@user`, `jobs/page.tsx`, `jobs/[id]/page.tsx`, `jobs/[id]/shelves/page.tsx`, `pdf/page.tsx`, `pdf/[id]/page.tsx`, `products/page.tsx` đều là `"use client"`.
- **Vì sao chưa ổn:**
  1. Bất kỳ uncaught render exception nào (ví dụ dữ liệu backend lệch shape, `EditItemModal` Strict Mode error, `StaticPolygon` gặp mảng rỗng) đều làm crash trắng toàn ứng dụng bằng fallback mặc định của Next.js mà không có UI khôi phục (`retry()`).
  2. Đánh dấu toàn bộ `DashboardLayout` và các trang là `"use client"` bỏ qua lợi ích cốt lõi của Next.js 16 App Router (Server Components, giảm JS bundle gửi xuống client, Streaming với `<Suspense>`, server-side auth check và prefetch với `<HydrationBoundary>`).
- **Tài liệu Next.js liên quan:**
  - `node_modules/next/dist/docs/01-app/01-getting-started/10-error-handling.md` (`error.tsx` với `{ error, retry }`, `global-error.tsx`, `not-found.tsx`)
  - `node_modules/next/dist/docs/01-app/02-guides/production-checklist.md` (*Error Handling*, *Client and Server Components*, *Streaming*)
  - `node_modules/next/dist/docs/01-app/02-guides/client-side-data-fetching/tanstack-query.md`
- **Hướng khắc phục cụ thể:**
  1. Bổ sung ngay `app/global-error.tsx`, `app/dashboard/error.tsx` (nhận `{ error, retry }` theo Next.js 16), `app/not-found.tsx`, và các `loading.tsx` phù hợp.
  2. Tách dần các route page thành Server Component shell (export `metadata`, kiểm tra session, tùy chọn prefetch với `<HydrationBoundary>`) và đẩy `"use client"` xuống đúng các interactive islands/views.

---

#### [W-08] Không encode URL path parameter trong `pdf.ts` / `shelves/page.tsx`, không validate `NEXT_PUBLIC_API_URL`, và track `.env` trong Git
- **Vị trí:**
  - `app/lib/api/pdf.ts:80-87, 146-168, 178, 206`
  - `app/dashboard/jobs/[id]/shelves/page.tsx:26`
  - `app/lib/config.ts:1`
  - `.gitignore:32-33` và `.env:1`
- **Mô tả & bằng chứng:**
  1. Trong `app/lib/api/pdf.ts`, `id` được nối thẳng vào URL (`${API_URL}/pdf/${id}`, `${API_URL}/pdf/${id}/pages/${pageNumber}`, `${API_URL}/pdf/${id}/annotated`, `${API_URL}/pdf/${id}/details/${encodedKey}`, `${API_URL}/pdf/${id}/added-boxes`) mà không dùng `encodeURIComponent(id)` (trong khi `jobs.ts` encode đầy đủ và `pdf.ts` chỉ encode `outputKey`). Tương tự `shelves/page.tsx:26` nối trực tiếp `/api/images/${data.image.storageKey}`.
  2. `app/lib/config.ts:1`: `export const API_URL = process.env.NEXT_PUBLIC_API_URL;` có kiểu `string | undefined`. Nếu thiếu biến môi trường khi build/deploy, mọi request sẽ âm thầm gọi tới `"undefined/jobs"` thay vì fail-fast.
  3. `.gitignore:32-33` có quy tắc `.env*` rồi lại bỏ qua bằng `!.env`, dẫn đến file `.env` đang được commit trong Git (`git ls-files .env` xác nhận). Hiện `.env` chỉ chứa `NEXT_PUBLIC_API_URL=http://localhost:8080` (không lộ secret), nhưng việc cho phép track `.env` tạo rủi ro cao bị commit nhầm secret trong tương lai và gắn cứng cấu hình local vào repo.
- **Tài liệu Next.js liên quan:** `node_modules/next/dist/docs/01-app/02-guides/production-checklist.md` (*Environment Variables*: đảm bảo `.env.*` được thêm vào `.gitignore`).
- **Hướng khắc phục cụ thể:**
  1. Bọc mọi dynamic path segment bằng `encodeURIComponent(...)` trong `pdf.ts` và `shelves/page.tsx`.
  2. Validate `NEXT_PUBLIC_API_URL` rõ ràng trong `app/lib/config.ts` (throw error rõ ràng hoặc dùng Zod env schema, bỏ dấu `/` dư ở cuối).
  3. Chuyển sang mẫu `.env.example` (commit) + ignore toàn bộ `.env*` (bỏ `!.env`).

---

#### [W-09] Bug mật khẩu toàn khoảng trắng và cập nhật user không nguyên tử trong `UpdateUserForm` / `users.ts`
- **Vị trí:**
  - `app/lib/schemas/user.schema.ts:30-38`
  - `app/components/users/UpdateUserForm.tsx:39-63`
  - `app/lib/api/users.ts:135-153`
- **Mô tả & bằng chứng:**
  1. **Bug silent no-op với mật khẩu toàn khoảng trắng:** `updatePasswordSchema` cho phép `value === "" || value.length >= 8` (không `.trim()`). Trong `UpdateUserForm.tsx:40`, `if (data.password !== "") payload.password = data.password;` nhận `"        "` (8 dấu cách) là hợp lệ -> gửi sang `updateUser()`. Nhưng `users.ts:144` kiểm tra `if (input.password && input.password.trim() !== "")` nên **bỏ qua không gọi `setUserPassword`**, hàm trả về thành công và đóng modal như thể đã đổi mật khẩu!
  2. **Non-atomic dual request:** `updateUser()` gọi lần lượt `authClient.admin.updateUser` rồi mới gọi `authClient.admin.setUserPassword`. Nếu bước 1 thành công (đã đổi name/email/username trên server) nhưng bước 2 thất bại, `UpdateUserForm` rơi vào `onError` và **không** `invalidateQueries({ queryKey: ["users"] })`, khiến danh sách trên UI lệch với database.
- **Hướng khắc phục cụ thể:**
  1. Thống nhất quy tắc mật khẩu trong `user.schema.ts` (ví dụ reject mật khẩu chứa toàn khoảng trắng hoặc không được có khoảng trắng đầu/cuối nếu backend không hỗ trợ, và bỏ `.trim()` bất nhất ở `users.ts`).
  2. Trong `UpdateUserForm`, chuyển `queryClient.invalidateQueries({ queryKey: ["users"] })` sang `onSettled` (hoặc track rõ phần nào đã cập nhật) để cache luôn phản ánh đúng trạng thái server khi xảy ra lỗi một phần.

---

#### [W-10] `PdfUploader` thiếu kiểm tra loại file khi kéo-thả; `PdfListPage` bỏ qua lỗi `getPdfConfig` và `window.open` thiếu `noopener,noreferrer`
- **Vị trí:**
  - `app/dashboard/pdf/PdfUploader.tsx:12-26, 40-52, 76-135`
  - `app/dashboard/pdf/page.tsx:35-38, 81-89, 182-192`
- **Mô tả & bằng chứng:**
  1. `PdfUploader.tsx:78-82`: `<input type="file" accept="application/pdf">` chỉ lọc hộp thoại chọn file của OS; khi người dùng **kéo-thả** file vào `onDrop`, `validateSelectedFiles()` chỉ kiểm tra `maxFiles` và `maxFileSizeMb`, **không kiểm tra** `file.type === "application/pdf"` hay đuôi `.pdf`.
  2. Các nút `Remove` (dòng 107) và `Clear` (dòng 126) không bị `disabled` trong lúc `uploadMutation.isPending`; `addFiles` dùng `setFiles([...files, ...])` thay vì functional update `prev => [...]`.
  3. `app/dashboard/pdf/page.tsx:35-38`: `useQuery` cho `getPdfConfig` không đọc `isPending`/`isError`. Nếu API `/pdf/config` lỗi, cả khu vực `PdfUploader` âm thầm biến mất mà không hề báo lỗi, và dropdown lọc trạng thái trống rỗng.
  4. `app/dashboard/pdf/page.tsx:188`: `window.open(pdfAnnotatedUrl(pdf.id), "_blank")` không truyền `"noopener,noreferrer"` (khác với `PdfToolbar.tsx:96` dùng `<a target="_blank" rel="noopener noreferrer">`).
- **Hướng khắc phục cụ thể:**
  1. Kiểm tra định dạng PDF (`file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")`) ngay trong `validateSelectedFiles` (hoặc lọc khi `addFiles` kèm thông báo lỗi); disable `Remove`, `Clear` và dropzone khi `uploadMutation.isPending`.
  2. Hiển thị trạng thái loading/error cho `configQuery` trong `PdfListPage`.
  3. Đổi nút Download sang `<a href={pdfAnnotatedUrl(pdf.id)} target="_blank" rel="noopener noreferrer">` (hoặc `window.open(url, "_blank", "noopener,noreferrer")`).

---

#### [W-11] `console.log` spam trong high-frequency pointer/mouse handlers và vấn đề hiệu năng/stale size của `MagnifierLens`
- **Vị trí:**
  - `features/pdf/hooks/useDragToScroll.ts:23, 36-39`
  - `features/pdf/components/MagnifierLens.tsx:32-38, 48-61, 75-106`
  - `features/pdf/components/PageImage.tsx:99`
  - `features/pdf/hooks/useBoxInteraction.ts:144`
- **Mô tả & bằng chứng:**
  1. `useDragToScroll.ts:36-39` in 4 dòng `console.log` trên **mỗi sự kiện `onPointerMove`**; `MagnifierLens.tsx:50` in `console.log(left, top)` trên **mỗi sự kiện `onMouseMove`**; `PageImage.tsx:99` log nguyên DOM element `<img>`.
  2. `MagnifierLens.tsx`: mỗi lần di chuột (60–120 lần/giây) gọi `setPosition(...)`, gây React re-render lại toàn bộ `MagnifierLens` **và** toàn bộ `<BoxLayer>` bên trong kính lúp (dòng 98-103) chỉ để thay đổi `left`/`top`.
  3. `MagnifierLens.tsx:32-35`: `imageSize` chỉ được đo 1 lần tại `onMouseEnter`. Nếu người dùng đổi `zoom` hoặc resize cửa sổ, kích thước bên trong kính lúp bị sai lệch tỷ lệ cho tới khi chuột rời ra và đi vào lại.
- **Hướng khắc phục cụ thể:**
  1. Xóa toàn bộ `console.log` debug khỏi production code.
  2. Tách `<BoxLayer>` trong `MagnifierLens` bằng `React.memo` và cập nhật vị trí lens/inner container bằng `ref` + CSS `transform: translate3d(...)` (hoặc `requestAnimationFrame`) để tránh re-render React mỗi frame di chuột.
  3. Cập nhật `imageSize` bằng `ResizeObserver` trên overlay container thay vì chỉ đọc ở `onMouseEnter`.

---

#### [W-12] `invalidateQueries` sau khi xóa kích hoạt request 404 thừa, và lỗi phân trang vượt giới hạn (`Page N of N-1`)
- **Vị trí:**
  - `app/dashboard/jobs/[id]/page.tsx:32-38`
  - `app/dashboard/pdf/[id]/page.tsx:52-58`
  - `app/dashboard/@user/page.tsx:32, 66-70, 174-181`
  - `app/dashboard/pdf/page.tsx:59-62, 204-211`
  - `app/dashboard/jobs/page.tsx:46-47, 148-155`
- **Mô tả & bằng chứng:**
  1. **Request 404 thừa sau khi xóa:** Tại `JobDetailPage` (dòng 35) và `PdfDetailPage` (dòng 55), `onSuccess` gọi `queryClient.invalidateQueries({ queryKey: ["jobs"] })` / `{ queryKey: ["pdf"] }` ngay trước `router.push(...)`. Vì component chi tiết vẫn đang mount trong lúc router chuyển trang, prefix invalidation lập tức kích hoạt refetch `GET /jobs/:id`, `GET /jobs/:id/shelves`, `GET /pdf/:id` cho bản ghi **vừa bị xóa**, tạo ra lỗi 404 trên network và có thể flash màn hình lỗi trước khi rời trang.
  2. **Phân trang lệch sau khi xóa mục cuối trang:** Ở `UserSlot` và `PdfListPage`, nếu đang ở trang `2` và xóa item cuối cùng của trang 2, state `page` vẫn giữ nguyên là `2` trong khi `totalPages` giảm xuống `1` -> giao diện hiển thị `"No users found."` / `"No files found."` kèm `"Page 2 of 1"`.
- **Hướng khắc phục cụ thể:**
  1. Trước khi điều hướng sau xóa, gọi `queryClient.removeQueries({ queryKey: ["jobs", id] })` (hoặc `["pdf", "detail", id]`), rồi mới `invalidateQueries` chính xác cho query danh sách (`exact: true` hoặc `["pdf", "list"]`, `["pdf", "recent"]`, `["pdf", "count"]`).
  2. Khi xóa thành công hoặc khi `page > totalPages`, clamp lại `page` về `Math.min(page, totalPages)` (lưu ý tính `effectivePage` hoặc kiểm tra trong `onSuccess` của `removeMutation`/`deleteMutation`).

---

#### [W-13] Các lỗi biên hình học, cảm ứng và tương thích môi trường trên PDF Viewer & Shelf Editor
- **Vị trí:**
  - `features/pdf/utils/geometry.ts:22-31` (`mouseToRatio`)
  - `features/pdf/utils/details.ts:3-5` (`createBoxKey`)
  - `features/shelves/components/EditablePolygon.tsx:26-143`
  - `features/shelves/components/StaticPolygon.tsx:43-56`
- **Mô tả & bằng chứng:**
  1. `geometry.ts:28-29`: `(event.clientX - rect.left) / rect.width` không kiểm tra `rect.width === 0 || rect.height === 0` -> nếu container chưa có kích thước, sinh ra `NaN`/`Infinity` làm hỏng tọa độ box.
  2. `details.ts:4`: `crypto.randomUUID().slice(0, 6)` vừa có nguy cơ trùng lặp (chỉ 24 bit entropy) vừa **ném `TypeError`** nếu ứng dụng được truy cập qua HTTP không phải `localhost` (ví dụ LAN IP `http://192.168.x.x:3000` trong mạng nội bộ công ty, nơi `isSecureContext === false`).
  3. `EditablePolygon.tsx`: thiếu `onPointerCancel` cho cả `<polygon>` và `<circle>` (nếu trình duyệt hủy pointer gesture, state `draggingIdx`/`isDraggingPolygon` bị kẹt), và thiếu `touch-none` trên SVG/phần tử kéo nên trên màn hình cảm ứng trình duyệt sẽ cuộn trang và ngắt thao tác kéo.
  4. `StaticPolygon.tsx:44-45`: `x={points[0].x}` truy cập trực tiếp phần tử `0` trong khi prop khai báo `points: Point[]` (không đảm bảo khác rỗng) -> có thể ném `TypeError`. Ngoài ra các thông số hiển thị SVG được hardcode quá lớn (`strokeWidth="16"`, `fontSize="85"`, `r="30"` ở cả `StaticPolygon` và `EditablePolygon`) — chỉ phù hợp ảnh độ phân giải rất cao (~3000–4000px), sẽ bị vỡ/che kín nếu ảnh có kích thước nhỏ hơn (ví dụ 800×600px).
- **Hướng khắc phục cụ thể:**
  1. Guard `if (rect.width === 0 || rect.height === 0)` trong `mouseToRatio`.
  2. Dùng ID đầy đủ hoặc fallback khi `crypto.randomUUID` không khả dụng (kiểm tra trùng trong `shownDetails`).
  3. Thêm `onPointerCancel` và class `touch-none` trên `EditablePolygon` / `<svg>`; chuyển `draggingIdx` / `lastPointer` sang `useRef` để giảm re-render không cần thiết.
  4. Kiểm tra `if (points.length === 0) return null;` trong `StaticPolygon` và tính `strokeWidth`, `fontSize`, `r` tỉ lệ theo `Math.max(imageWidth, imageHeight)`.

---

#### [W-14] Thiếu HTTP Security Headers trong `next.config.ts` và thông báo lỗi `saveError` không thể đóng trong `ShelfEditor`
- **Vị trí:**
  - `next.config.ts:1-7`
  - `features/shelves/components/ShelfEditor.tsx:25-32`, `features/shelves/hooks/useShelfEditor.ts:66-78`
- **Mô tả & bằng chứng:**
  1. `next.config.ts` hoàn toàn trống (`const nextConfig: NextConfig = {};`), chưa cấu hình các security headers tối thiểu cho production (như `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` / `frame-ancestors`, `Referrer-Policy`). *(Nếu triển khai sau reverse proxy như Nginx/Cloudflare đã set sẵn headers thì cần xác minh ở tầng hạ tầng — **Needs verification**).*
  2. Trong `ShelfEditor.tsx:25-32`, `editor.saveError` render một toast cố định (`fixed top-4 right-4`) không có nút đóng (`Dismiss`) và không tự ẩn. Khi lỗi xảy ra từ `EditItemModal` (`handleSaveInfo`) lúc không chọn polygon nào, không có nút `Cancel` nào gọi `mutation.reset()`, khiến thông báo lỗi bị treo vĩnh viễn trên màn hình.
- **Tài liệu Next.js liên quan:** `node_modules/next/dist/docs/01-app/02-guides/production-checklist.md` (*Security: Content Security Policy*).
- **Hướng khắc phục cụ thể:**
  1. Bổ sung `async headers()` trong `next.config.ts` với bộ security headers chuẩn (kèm `connect-src` và `img-src` khớp `NEXT_PUBLIC_API_URL`).
  2. Thêm nút đóng gọi `mutation.reset()` cho alert lỗi trong `ShelfEditor.tsx`, đồng thời hiển thị lỗi trực tiếp bên trong `EditItemModal` khi lưu info thất bại.

---

### Suggestion

#### [S-01] Sửa các lỗi chính tả CSS, UI text và trạng thái rỗng gây hiểu nhầm
- **Vị trí:**
  - `app/dashboard/jobs/page.tsx:54`: `className="panel flex items-eznd gap-3 p-4"` -> sai chính tả Tailwind (`items-eznd` không tồn tại, đúng là `items-end`), làm nút `Create job` bị kéo giãn chiều cao lệch với input.
  - `features/shelves/components/ItemCard.tsx:44`: chữ `"Editingl"` thừa ký tự `l` (đúng là `"Editing"`).
  - `features/shelves/components/InfoList.tsx:62-66`: khi danh sách `items` rỗng ban đầu (`query === ""`), hiển thị `No product match ""` thay vì `"No items found"`.
- **Hướng khắc phục cụ thể:** Sửa `items-eznd` -> `items-end`, `Editingl` -> `Editing`, và phân tách empty state `query ? \`No product match "${query}"\` : "No items yet."`.

---

#### [S-02] Cải thiện Responsive cho màn hình nhỏ / tablet
- **Vị trí:**
  - `app/dashboard/layout.tsx:26-48` (`w-56` cố định + `overflow-hidden` + `grid-cols-[minmax(0,1fr)_minmax(380px,520px)]` không có breakpoint mobile)
  - `app/dashboard/pdf/[id]/page.tsx:90` (`grid-cols-5` cố định)
  - `features/pdf/components/PdfViewer.tsx:46, 80` (sidebar `w-24` + panel `w-72` không ẩn/thu gọn trên màn hình hẹp)
- **Vì sao chưa ổn:** Trên màn hình dưới ~1024px, layout dashboard tràn ngang và bị cắt nội dung do `overflow-hidden`.
- **Hướng khắc phục cụ thể:** Chuyển grid dashboard sang 1 cột trên mobile (`grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(380px,520px)]`), thêm drawer/collapsible sidebar cho mobile, và dùng `grid-cols-2 sm:grid-cols-5` cho thanh thông tin PDF.

---

#### [S-03] Cải thiện Accessibility (a11y) cho Modal, Keyboard Navigation và Controls
- **Vị trí:**
  - `app/components/auth/AuthModal.tsx:10-24`, `app/components/users/CreateUserForm.tsx:52-125`, `app/components/users/UpdateUserForm.tsx:86-160` (dùng `<div>` cố định thay vì `<dialog>` hoặc `role="dialog" aria-modal="true"`, không hỗ trợ phím `Escape`, không có focus trap và backdrop click)
  - `app/components/DeleteButton.tsx:50-53` (`<dialog>` cho phép bấm `Escape` đóng khi `isDeleting === true` vì thiếu `onCancel` guard)
  - `features/pdf/components/DetailCard.tsx:35-40`, `features/shelves/components/ItemCard.tsx:23-27` (dùng `<div>` có `onClick` nên không focus/kích hoạt được bằng bàn phím)
  - `features/pdf/components/BoxOverlay.tsx:76-84` (nút `"x"` thiếu `aria-label="Delete box"`), `app/dashboard/pdf/page.tsx:96` (`<select>` thiếu `aria-label` hoặc `<label>`)
- **Hướng khắc phục cụ thể:** Chuẩn hóa toàn bộ modal sang `<dialog>` (hoặc component Dialog dùng chung có `aria-modal`, `Escape`, focus management); chặn `onCancel` khi `DeleteButton` đang xóa; dùng `<button>` hoặc thêm `role="button" tabIndex={0} onKeyDown` cho các card tương tác; bổ sung `aria-label` cho các icon/select controls.

---

#### [S-04] Hoàn thiện cấu hình TanStack Query và kích hoạt ESLint Plugin Query
- **Vị trí:**
  - `app/providers.tsx:1-12`
  - `package.json:12-29`
  - `eslint.config.mjs:1-18`
- **Mô tả & bằng chứng:**
  - `QueryClient` tạo với cấu hình mặc định hoàn toàn (`staleTime: 0`, `retry: 3`), khiến mọi chuyển tab/mount đều refetch ngay lập tức và retry 3 lần kể cả với lỗi `401`/`403`/`404`.
  - `@tanstack/react-query-devtools` nằm ở `dependencies` (thay vì `devDependencies`) và không được import ở đâu.
  - `@tanstack/eslint-plugin-query` đã cài trong `devDependencies` nhưng chưa thêm vào `eslint.config.mjs`.
- **Tài liệu Next.js liên quan:** `node_modules/next/dist/docs/01-app/02-guides/client-side-data-fetching/tanstack-query.md` (khuyến nghị browser singleton `getQueryClient()` khi phối hợp SSR/Suspense và cấu hình `staleTime` phù hợp).
- **Hướng khắc phục cụ thể:** Cấu hình `defaultOptions.queries` (`staleTime` hợp lý, không retry lỗi 4xx), thêm `@tanstack/eslint-plugin-query` vào `eslint.config.mjs`, và gỡ bỏ hoặc đưa `@tanstack/react-query-devtools` sang `devDependencies` kèm render có điều kiện ở dev.

---

#### [S-05] Tối ưu truy vấn thống kê và xử lý trạng thái lỗi ở `AdminSlot`
- **Vị trí:** `app/dashboard/@admin/page.tsx:8-47`
- **Mô tả & bằng chứng:**
  - `AdminSlot` gọi `listJobs()` (tải toàn bộ danh sách jobs) chỉ để lấy `.length`, và gọi 2 request `listPdfConversions(1, 1)` + `listPdfConversions(1, 1, "FAILED")` để lấy `.total`.
  - Không xử lý `isError`/`isPending` (mọi lỗi đều hiển thị `"–"`, không phân biệt được đang tải hay lỗi API).
  - Dù thư mục mang tên `@admin`, slot này hiển thị cho mọi user có `session` (không riêng admin).
- **Hướng khắc phục cụ thể:** Tạo endpoint tổng hợp thống kê phía backend (ví dụ `GET /dashboard/stats`) nếu khả thi, hiển thị trạng thái lỗi rõ ràng khi query thất bại, và đặt lại tên slot (`@stats`) nếu dự định hiển thị cho mọi người dùng.

---

#### [S-06] Xử lý trạng thái lỗi tải ảnh và ảnh đã cache trên `PageImage` & `PageThumbnail`
- **Vị trí:**
  - `features/pdf/components/PageImage.tsx:41-44, 92-108`
  - `features/pdf/components/PageThumbnail.tsx:16-43`
- **Mô tả & bằng chứng:**
  - Khi ảnh lỗi (`onError`), cả 2 component chỉ tắt loading (`setLoadedUrl(imageUrl)` / `setIsLoading(false)`), hiển thị icon ảnh vỡ và vẫn vẽ `BoxLayer` đè lên vùng ảnh lỗi mà không có thông báo hay nút thử lại.
  - Trong `PageThumbnail.tsx:17, 25-39`, `isLoading` khởi tạo là `true` và gắn `hidden` (`display: none`) lên `<img>`. Nếu ảnh đã có sẵn trong cache trình duyệt trước khi React gắn event `onLoad` (hoặc trình duyệt trì hoãn tải ảnh `display: none`), skeleton có nguy cơ bị treo.
- **Hướng khắc phục cụ thể:** Thêm state `hasError` để hiện UI fallback + nút retry; với `PageThumbnail`, dùng `opacity-0` thay vì `hidden` và kiểm tra `imgRef.current?.complete` trong `useEffect`.

---

#### [S-07] Cải thiện UX/State nhỏ tại `ShelvesSection`, `UserSlot`, `CreateUserForm` và `UpdateUserForm`
- **Vị trí:**
  - `app/dashboard/jobs/[id]/ShelvesSection.tsx:85, 111-163`
  - `app/dashboard/@user/page.tsx:146-163`
  - `app/components/users/CreateUserForm.tsx:111-121`, `app/components/users/UpdateUserForm.tsx:147-156`
- **Mô tả & bằng chứng:**
  - `ShelfRow` khởi tạo `const [name, setName] = useState(shelf.name)` một lần -> nếu `shelf.name` thay đổi từ refetch bên ngoài, bấm `Rename` sẽ điền tên cũ; đồng thời input đổi tên không hỗ trợ phím `Enter` để lưu hay `Escape` để hủy.
  - `UserSlot`: nút `Ban` / `Unban` không disable khi `banMutation.isPending` / `unbanMutation.isPending` (có thể double-click).
  - `CreateUserForm` / `UpdateUserForm`: nút `Cancel` không disable khi mutation đang `isPending`.
- **Hướng khắc phục cụ thể:** Reset `setName(shelf.name)` khi bấm nút `Rename` và bọc input trong `<form>` (hoặc xử lý `Enter`/`Escape`); disable các nút action/Cancel khi mutation tương ứng đang `isPending`.

---

#### [S-08] Dọn dẹp cấu hình thừa, dead code và bổ sung unit tests cho logic thuần
- **Vị trí:**
  - `tsconfig.json:32`: đường dẫn include không tồn tại `"features/shelves/components/ItemEditModel"`
  - `app/lib/api/users.ts:107-124`: `getUser` và `setRole` được export nhưng không sử dụng ở bất kỳ đâu
  - `features/shelves/utils/geometry.ts:14-24`: `polygonToBBox` không được sử dụng
  - `README.md`: vẫn giữ nguyên template mặc định của `create-next-app`
  - `package.json`: có `vitest` nhưng chưa có test nào
- **Hướng khắc phục cụ thể:** Xóa entry thừa trong `tsconfig.json`, dọn các hàm chưa dùng (hoặc ghi chú rõ nếu giữ lại cho tính năng sắp tới), cập nhật `README.md` với hướng dẫn env/chạy dự án, và viết unit test Vitest cho các pure functions quan trọng (`features/pdf/utils/geometry.ts`, `details.ts`, `features/shelves/utils/geometry.ts`, `search.ts`, và các Zod schemas).

---

#### [S-09] Chuẩn hóa API client, trích xuất thông điệp lỗi và event typing trong React 19
- **Vị trí:**
  - `app/lib/api/jobs.ts`, `app/lib/api/pdf.ts`, `app/lib/api/products.ts`
  - `app/components/DeleteButton.tsx:36` (`(err as Error).message`)
  - `app/dashboard/jobs/[id]/EditJobForm.tsx:27`, `app/dashboard/pdf/page.tsx:64` (dùng `FormEvent`) vs `LoginForm.tsx:23`, `JobsPage.tsx:37` (dùng `React.SubmitEvent`)
- **Mô tả & bằng chứng:**
  - `pdf.ts` có helper `getResponseErrorMessage` đọc `body.message` từ backend, trong khi `jobs.ts` và `products.ts` chỉ trả về `Could not ...: ${response.status}` nên mất thông điệp lỗi chi tiết từ NestJS/API.
  - `DeleteButton.tsx:36` ép kiểu `(err as Error).message` không an toàn nếu exception không phải instance của `Error`.
  - Event type cho `onSubmit` đang dùng lẫn lộn giữa `FormEvent<HTMLFormElement>` và `React.SubmitEvent<HTMLFormElement>`.
- **Hướng khắc phục cụ thể:** Tạo shared `apiFetch<T>()` tập trung (`credentials: "include"`, parse error message thống nhất, xử lý 401); dùng `err instanceof Error ? err.message : "Action failed"` trong `DeleteButton`; thống nhất một kiểu event type cho form submit trên toàn codebase.

---

#### [S-10] Bổ sung `metadata` cho các route con để tận dụng template title
- **Vị trí:** `app/layout.tsx:16-19`, `app/login/page.tsx`, `app/register/page.tsx`, `app/dashboard/**/page.tsx`
- **Mô tả & bằng chứng:** `app/layout.tsx` đã định nghĩa `title: { default: "Management", template: "%s · Management" }`, nhưng không có trang nào trong ứng dụng export `metadata` hay `generateMetadata` (một phần vì các trang dashboard đều đang là `"use client"`).
- **Hướng khắc phục cụ thể:** Export `metadata` tại `app/login/page.tsx`, `app/register/page.tsx`, và các Server Component wrapper của từng trang trong `/dashboard/*` (ví dụ `Jobs · Management`, `PDF · Management`, `Products · Management`).

---

## 6. Review theo 6 hạng mục

### 6.1. Compile / Runtime / Routes
- **Trạng thái biên dịch:** Sạch — `tsc --noEmit --incremental false`, `pnpm lint`, `get_compilation_issues`, và `compile_route` cho 13/13 route đều không có lỗi.
- **Routing:** Cấu trúc Parallel Routes (`@sidebar`, `@activity`, `@user`, `@admin`, `@modal`) có đủ `default.tsx` để tránh 404 khi soft/hard navigation. Tuy nhiên có lỗi logic lớn ở `app/dashboard/layout.tsx:24` khi dùng `pathname === "/dashboard"` làm hỏng giao diện nền khi Intercepting Route `@modal/(..)login` kích hoạt (**W-02**).
- **Runtime:** Phát hiện 2 lỗi runtime/chức năng rõ ràng: `EditItemModal` ném `InvalidStateError` trong React 19 Strict Mode (**W-01**) và `ShelfEditor` làm biến mất polygon của non-admin (**C-03**); ngoài ra có nguy cơ `NaN` khi chia `rect.width === 0` (`geometry.ts`) và `TypeError` với `crypto.randomUUID()` trên non-HTTPS LAN hoặc `points[0]` rỗng (`StaticPolygon`) (**W-13**).
- **Hydration:** Không phát hiện dấu hiệu hydration mismatch trực tiếp từ `Date.now()`/`Math.random()` trong render ban đầu; tuy nhiên `new Date(...).toLocaleString("en-GB")` trong các Client Components chỉ chạy sau khi `useQuery` có data phía client nên hiện không gây mismatch (cần lưu ý nếu chuyển sang SSR/Hydration sau này).

### 6.2. Next.js 16 App Router
- **Server vs Client Components:** Toàn bộ khu vực `/dashboard` đang hoạt động như một SPA thuần túy trong Next.js (100% page là `"use client"`), chưa khai thác Server Components, Streaming `<Suspense>` hay `<HydrationBoundary>` prefetching theo tài liệu Next.js 16.
- **Caching & Revalidation:** `cacheComponents` không bật trong `next.config.ts`; dữ liệu hoàn toàn do TanStack Query quản lý ở client với `staleTime: 0` mặc định (**S-04**).
- **Error Boundaries, Loading & Not Found:** Thiếu hoàn toàn `error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx` (**W-07**).
- **Metadata:** Root layout có `title.template`, nhưng các trang con chưa tận dụng (**S-10**).

### 6.3. Security / API
- **Path Traversal & DoS:** Nghiêm trọng tại `app/api/images/[imageName]/route.ts` (**C-01**).
- **Authentication & Authorization:** Chưa có `proxy.ts` hoặc server-side route protection cho `/dashboard/*` (**C-02**). Các kiểm tra `isAdmin` ở frontend chỉ mang tính hiển thị UI — backend bắt buộc phải enforce RBAC độc lập (**Needs verification**).
- **Session & Cache Isolation:** Khi đăng nhập/đăng ký qua form hoặc impersonate, cache TanStack Query không được dọn sạch (`clear()`), có nguy cơ hiển thị hoặc giữ lại dữ liệu phiên trước (**W-03**).
- **Cookies & CSRF:** Mọi `fetch` đều truyền `credentials: "include"` sang `NEXT_PUBLIC_API_URL` (`http://localhost:8080`). Cấu hình cookie (`HttpOnly`, `Secure`, `SameSite`) và CORS/CSRF protection phụ thuộc vào backend `better-auth`/NestJS (**Needs verification**).
- **XSS / Reverse Tabnabbing:** Không sử dụng `dangerouslySetInnerHTML`. Cần thêm `"noopener,noreferrer"` cho `window.open` ở `PdfListPage` (**W-10**) và thêm security headers/CSP trong `next.config.ts` (**W-14**).
- **Environment Variables & URL Encoding:** `.env` đang được track trong Git, `API_URL` chưa được validate lúc khởi động, và `pdf.ts` thiếu `encodeURIComponent(id)` (**W-08**).

### 6.4. React 19 / Performance
- **High-frequency Handlers & Re-renders:** `useDragToScroll` và `MagnifierLens` chứa `console.log` chạy ở mỗi sự kiện `pointermove`/`mousemove`; `MagnifierLens` re-render toàn bộ `<BoxLayer>` theo từng chuyển động chuột (**W-11**).
- **State Sync & Effects:** `useShelfEditor` fork `initialItems` vào `useState` một lần (**W-06**); `EditItemModal` thiếu cleanup cho `showModal()` trong `useEffect` (**W-01**).
- **Network Waterfalls & Polling:** `usePdfEditor` gửi vòng lặp tuần tự N+1 `PATCH` request cho cả các box không sửa (**W-05**); `AdminSlot` tải toàn bộ mảng jobs chỉ để đếm `.length` (**S-05**); xóa job/pdf từ trang detail gây refetch 404 thừa (**W-12**). Polling 1s ở `PdfListPage` và 3s ở `PdfDetailPage` có điều kiện tự dừng hợp lý.
- **Bundle & Dependencies:** `@tanstack/react-query-devtools` đặt ở `dependencies` dù không dùng; `sharp` chỉ dùng trong Route Handler (server-only) nên không lọt vào client bundle.

### 6.5. TypeScript / Clean Code
- **Type Safety:** Rất tốt ở mặt không dùng `any` tường minh hay `@ts-ignore`. Một vài điểm cần siết chặt hơn: `API_URL` đang là `string | undefined`, `pdf.ts` trả thẳng `response.json()` (ngầm `Promise<any>`), và `DeleteButton.tsx:36` ép `(err as Error)` (**W-08**, **S-09**).
- **Separation of Concerns:** Tách module rõ ràng giữa `app/lib/api`, `app/lib/schemas`, `features/pdf`, `features/shelves`.
- **Duplication & Dead Code:** Thiếu helper `apiFetch` chung dẫn đến xử lý lỗi không đồng bộ giữa `jobs.ts`, `products.ts` và `pdf.ts`; còn một số dead exports (`getUser`, `setRole`, `polygonToBBox`) và entry hỏng trong `tsconfig.json` (**S-08**, **S-09**).

### 6.6. UX / Edge Cases
- **Loading / Empty / Error States:** Thiếu xử lý lỗi cho `getPdfConfig` (`PdfListPage`), `AdminSlot`, `stopImpersonateMutation` (`ActivitySlot`), `handleLogout` (`ActivitySlot`), và `onError` của ảnh (`PageImage`, `PageThumbnail`). `ShelfEditor` có alert lỗi không thể đóng (**W-14**).
- **Form Validation & Submit Safety:** Form auth có thể kẹt loading khi lỗi mạng (**W-04**); mật khẩu toàn khoảng trắng bị bỏ qua im lặng khi sửa user (**W-09**); kéo-thả PDF không kiểm tra định dạng (**W-10**); nút `Cancel`/`Remove`/`Ban`/`Unban` chưa disable đồng bộ khi `isPending` (**S-07**).
- **Race Conditions & Data Loss:** Chỉnh sửa PDF box trong lúc đang lưu bị `setDraft(null)` ghi đè mất (**W-05**); không có cảnh báo mất thay đổi khi rời trang.
- **Pagination, Responsive & Accessibility:** Lỗi trang trống `Page N of N-1` sau khi xóa (**W-12**); layout dashboard tràn ngang trên màn hình nhỏ (**S-02**); các modal custom và card click thiếu chuẩn a11y/keyboard (**S-03**).

---

## 7. Positive Findings — Những phần code đang làm tốt

1. **Strict TypeScript sạch và kỷ luật:** 0 lỗi `tsc --noEmit`, 0 lỗi `eslint`, không có bất kỳ `any` hay `@ts-ignore` nào trong toàn bộ `app/` và `features/`.
2. **Kiến trúc Feature-based rõ ràng:** `features/pdf` và `features/shelves` tách gọn `components/`, `hooks/`, `types/`, `utils/`, và barrel `index.ts`. Các hàm tính toán hình học (`geometry.ts`) và tìm kiếm tiếng Việt có dấu/không dấu (`search.ts`) là pure functions gọn gàng, dễ bảo trì và viết unit test.
3. **Kỹ thuật xử lý tọa độ & tương tác đồ họa chuẩn xác:**
   - PDF viewer chuẩn hóa tọa độ hộp về tỉ lệ `[0..1]` (`boxToStyle`, `moveBox`, `resizeBox`) giúp overlay chính xác ở mọi mức zoom.
   - Shelf editor dùng `getScreenCTM().inverse()` chuyển tọa độ chuột sang hệ tọa độ SVG `viewBox`, kết hợp `clampPoint` và `translatePolygonWithinBounds` để giữ polygon trong khung ảnh.
4. **Validation schema bằng Zod v4 có chủ đích:** `app/lib/schemas/user.schema.ts` hỗ trợ tốt tên tiếng Việt/Unicode (`/^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u`) và phân tách rõ schema tạo mới với cập nhật.
5. **Polling thông minh với TanStack Query:** `refetchInterval` dạng hàm động ở `PdfListPage` và `PdfDetailPage` chỉ poll khi thực sự có tài liệu đang `PENDING` hoặc `PROCESSING`, tránh lãng phí request khi đã hoàn tất.
6. **Hệ thống design tokens gọn gàng với Tailwind CSS v4:** `app/globals.css` tổ chức biến CSS và `@theme inline` mạch lạc, kết hợp utility component classes (`.btn`, `.panel`, `.table`, `.input`) giúp UI đồng nhất và giữ JSX gọn.

---

## 8. Recommended Fix Order

### Giai đoạn 1 — Khắc phục khẩn cấp (Security & Core Broken Features)
1. **[C-01]** Vá lỗ hổng Path Traversal, bổ sung auth check và giới hạn/cache xử lý `sharp` tại `app/api/images/[imageName]/route.ts`.
2. **[C-02]** Triển khai route protection cho `/dashboard/*` (`proxy.ts` + xác thực session trên server + xử lý 401 tập trung) và kiểm tra lại RBAC phía backend.
3. **[C-03]** Sửa bug biến mất polygon & khóa tương tác của non-admin trên `ShelfEditor` / `ImageArea`.
4. **[W-01]** Sửa `useEffect` mở `<dialog>` trong `EditItemModal.tsx` (guard `!dialog.open` + cleanup `dialog.close()` + truyền `isSaving`/error/validation).
5. **[W-03] & [W-04]** Bọc `try/catch/finally` cho mọi auth call và gọi `queryClient.clear()` khi login/register/impersonate/logout.

### Giai đoạn 2 — Ổn định dữ liệu, Resilience & Bug Logic
6. **[W-05]** Tối ưu `usePdfEditor` chỉ lưu các mục thay đổi, khóa chỉnh sửa khi `isSaving` (chống mất dữ liệu), và thêm cảnh báo `beforeunload`.
7. **[W-06]** Loại bỏ state `items` nhân bản trong `useShelfEditor`, dùng trực tiếp dữ liệu từ TanStack Query.
8. **[W-07]** Thêm `app/global-error.tsx`, `app/dashboard/error.tsx`, `app/not-found.tsx` và `loading.tsx`.
9. **[W-02]** Sửa `DashboardLayout` dùng `useSelectedLayoutSegment()` để không làm trắng nền khi mở `@modal/(..)login` và `(..)register`.
10. **[W-08] & [W-09] & [W-10]** Encode toàn bộ path params trong `pdf.ts`/`shelves/page.tsx`, validate `API_URL`, gỡ `.env` khỏi Git, sửa bug password toàn khoảng trắng & invalidate cache khi update user lỗi một phần, kiểm tra định dạng PDF khi kéo-thả và thêm `noopener,noreferrer`.

### Giai đoạn 3 — Hiệu năng, Bảo mật nâng cao & Edge Cases
11. **[W-11]** Xóa toàn bộ `console.log` debug và tối ưu `MagnifierLens` tránh re-render `<BoxLayer>` ở 60fps + dùng `ResizeObserver`.
12. **[W-12] & [W-13] & [W-14]** Sửa 404 refetch sau xóa + clamp phân trang, xử lý biên hình học/touch (`mouseToRatio`, `createBoxKey`, `onPointerCancel`, `touch-none`, scale SVG theo kích thước ảnh), cấu hình security headers trong `next.config.ts` và nút đóng cho `saveError`.

### Giai đoạn 4 — Polish, DX, Accessibility & Kiến trúc dài hạn
13. **[S-01] -> [S-10]** Sửa typo (`items-eznd`, `Editingl`), cải thiện responsive và a11y, bật `@tanstack/eslint-plugin-query`, tinh chỉnh `QueryClient` defaults, chuẩn hóa `apiFetch`, bổ sung page `metadata`, dọn dead code/config thừa và viết unit test Vitest cho các hàm hình học & validation.

---

## 9. Final Assessment

| Tiêu chí | Đánh giá | Nhận xét ngắn gọn |
|---|---|---|
| **Kiến trúc (Architecture)** | **Trung bình – Khá** | Tách feature (`features/pdf`, `features/shelves`) tốt và dễ hiểu, nhưng chưa khai thác mô hình Server Components / Streaming / Error Boundaries của Next.js 16 App Router (đang vận hành như CSR SPA). |
| **Bảo mật (Security)** | **Yếu (Cần vá ngay)** | Có lỗ hổng Path Traversal trực tiếp tại `/api/images/[imageName]`, thiếu route protection cho `/dashboard/*`, chưa dọn query cache khi đổi phiên đăng nhập, `.env` bị track trong Git và thiếu security headers. |
| **Hiệu năng (Performance)** | **Trung bình** | Tương tác drag/zoom và `MagnifierLens` đang bị ảnh hưởng bởi `console.log` spam và re-render liên tục; `usePdfEditor` lưu tuần tự N+1 request; `AdminSlot` fetch thừa dữ liệu. |
| **Maintainability** | **Khá** | Strict TypeScript rất sạch (0 `any`, 0 lỗi lint/tsc), code gọn và nhất quán về phong cách; tuy nhiên **0% test coverage** và thiếu lớp `apiFetch` dùng chung sẽ tăng rủi ro regression khi mở rộng. |
| **Production Readiness** | **Chưa sẵn sàng (No-Go)** | Cần hoàn thành tối thiểu **Giai đoạn 1 và Giai đoạn 2** (vá Path Traversal, dựng Auth Guard, sửa lỗi ShelfEditor/EditItemModal/PdfEditor save race condition và thêm Error Boundaries) trước khi phát hành production. |
