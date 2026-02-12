# UI/UX Design: VisualDB

## 1. Global Layout
- **Fixed Sidebar (Left)**
  - **Logo**: "VisualDB" (Top Left)
  - **Navigation**:
    - 🏠 Home (Dashboard)
    - 👥 Users (User Explorer)
    - 🔌 Connections
    - ⚙️ Settings
  - **Connection Switcher**: Dropdown to switch between DB connections.
- **Main Content Area (Right)**
  - **Header**: Breadcrumbs, Global Search (User search), User Profile Menu.
  - **Content**: Dynamic content based on routing.

## 2. Key Screens

### 2.1 Dashboard & User Overview ("One-Glance View")
> Combined view to see high-level metrics and user list simultaneously.

- **Top Section: KPI Cards**
  - Total Users
  - New Users (Last 7 days)
  - Active Users (Live/Daily)
  - Custom Metric (e.g., Paying Users)
- **Middle Section: User Data Grid**
  - **Toolbar**: Search, Filters (e.g., "Signed up > 7d ago"), Columns Toggle.
  - **Table**:
    - Columns: Name, Email, Status, Joined Date, etc.
    - Actions: "View Profile" button (hover).
  - **Pagination**: "Showing 1-50 of 1,240 users".

### 2.2 User Profile (Detail View)
> Deep dive into a single user entity.

- **Header (Profile Card)**
  - Avatar, Name, Email (Large).
  - Key Status Badges (e.g., "Active", "Premium").
  - Quick Actions: "Copy ID", "Ban User" (Mockup).
- **Tabs Interface (Relations)**
  - **Overview**: Summary stats for this user.
  - **Orders**: List of orders linked to this user.
  - **Logs**: Activity logs.
  - **Raw Data**: Full JSON/Table view of the user record.

## 3. Design System (Preview)
- **Font**: Inter or Geist Sans.
- **Visual Style**: **21st.dev Style (Minimalist & Clean)**
  - **Color Palette**: Strictly Grayscale & White.
    - Background: Pure White (#FFFFFF) or Suburban Gray (#FAFAFA).
    - Borders: Subtle Gray (#E5E7EB).
    - Text: Primary Black (#000000), Secondary Gray (#6B7280).
  - **Components**:
    - Cards: Thin borders, no shadows, sharp or slightly rounded corners (sm).
    - Buttons: Black background (primary), White with border (secondary).
    - Badges: Outline style (e.g., black border, white bg).
