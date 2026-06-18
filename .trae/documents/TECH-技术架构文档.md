## 1. 架构设计

```mermaid
graph TD
    subgraph "前端层"
        A["React SPA"] --> B["路由管理 (React Router)"]
        A --> C["状态管理 (Zustand)"]
        A --> D["UI组件 (Tailwind CSS)"]
        A --> E["日历组件"]
        A --> F["图表组件"]
    end
    
    subgraph "API层"
        G["REST API (Express)"] --> H["认证中间件"]
        G --> I["请求校验"]
        G --> J["响应格式化"]
    end
    
    subgraph "服务层"
        K["研讨间服务"] --> L["排期管理"]
        M["占用合并拆分服务"] --> N["时段合并算法"]
        M --> O["时段拆分算法"]
        P["共享额度服务"] --> Q["额度池管理"]
        R["并发控制服务"] --> S["分布式锁"]
        R --> T["事务管理"]
        U["设备服务"] --> V["借用登记"]
    end
    
    subgraph "数据层"
        W["SQLite 数据库"] --> X["研讨间表"]
        W --> Y["预约记录表"]
        W --> Z["额度池表"]
        W --> AA["设备表"]
        W --> AB["借用记录表"]
        W --> AC["用户表"]
        W --> AD["院系表"]
    end
    
    subgraph "外部服务"
        AE["Mock 数据服务"] --> AF["初始化数据"]
    end
```

## 2. 技术描述

- **前端**: React@18 + TypeScript + Vite + React Router DOM@6 + TailwindCSS@3 + Zustand + lucide-react + date-fns
- **后端**: Express@4 + TypeScript
- **数据库**: SQLite（本地存储，适合演示）
- **初始化工具**: vite-init
- **并发控制**: 基于内存的分布式锁实现（单实例场景）
- **图表**: 原生 Canvas 实现轻量级图表

## 3. 核心模块架构

### 3.1 研讨间排期模块

```mermaid
graph LR
    A["排期控制器"] --> B["研讨间服务"]
    B --> C["获取研讨间列表"]
    B --> D["获取研讨间详情"]
    B --> E["获取排期数据"]
    B --> F["创建预约"]
    B --> G["取消预约"]
    F --> H["时段合并服务"]
    H --> I["检测相邻时段"]
    H --> J["合并占用区间"]
    G --> K["时段拆分服务"]
    K --> L["判断是否合并时段"]
    K --> M["拆分占用区间"]
    F --> N["额度服务"]
    N --> O["分布式锁"]
    N --> P["额度扣减"]
```

### 3.2 占用合并拆分模块

```mermaid
flowchart TD
    A["新预约请求"] --> B["获取用户已有预约"]
    B --> C["按研讨间分组"]
    C --> D["排序预约时段"]
    D --> E["检测相邻时段"]
    E --> F{"是否相邻?"}
    F -->|是| G["合并时段"]
    F -->|否| H["保持独立"]
    G --> I["更新预约记录"]
    H --> I
    I --> J["返回合并结果"]
```

```mermaid
flowchart TD
    A["取消预约请求"] --> B["获取原预约记录"]
    B --> C{"是否为合并时段?"}
    C -->|是| D["查找相邻预约"]
    C -->|否| E["直接取消"]
    D --> F["计算取消后剩余时段"]
    F --> G["拆分预约记录"]
    G --> H["更新后续预约"]
    E --> I["返还额度"]
    H --> I
    I --> J["更新预约状态"]
```

### 3.3 共享额度模块

```mermaid
graph LR
    A["院系额度池"] --> B["总额度配置"]
    A --> C["已用额度统计"]
    A --> D["剩余额度计算"]
    E["额度操作"] --> F["扣减额度"]
    E --> G["返还额度"]
    E --> H["额度调拨"]
    F --> I["余额检查"]
    I --> J{"充足?"}
    J -->|是| K["执行扣减"]
    J -->|否| L["抛出异常"]
```

### 3.4 并发扣减模块

```mermaid
flowchart TD
    A["并发预约请求1"] --> G
    B["并发预约请求2"] --> G
    C["并发预约请求N"] --> G
    G["获取锁 (departmentId)"]
    G --> H{"获取成功?"}
    H -->|是| I["读取当前余额"]
    H -->|否| J["等待重试 (最多3次)"]
    J --> G
    I --> K["计算新余额"]
    K --> L{"余额 >= 0?"}
    L -->|是| M["更新余额"]
    L -->|否| N["回滚+释放锁"]
    M --> O["创建预约记录"]
    O --> P["释放锁"]
    P --> Q["返回成功"]
    N --> R["返回失败"]
```

## 4. 路由定义

| 路由路径 | 页面名称 | 权限要求 |
|----------|----------|----------|
| /login | 登录页 | 公开 |
| / | 首页 | 登录用户 |
| /rooms | 研讨间列表 | 登录用户 |
| /rooms/:id | 研讨间详情/排期 | 登录用户 |
| /booking/confirm | 预约确认 | 登录用户 |
| /my-bookings | 我的预约 | 登录用户 |
| /equipment | 设备借用 | 登录用户 |
| /admin/rooms | 研讨间管理 | 系统管理员 |
| /admin/quota | 额度管理 | 系统管理员/院系管理员 |
| /admin/statistics | 统计分析 | 系统管理员/院系管理员 |

## 5. API 定义

### 5.1 认证接口

```typescript
// POST /api/auth/login
interface LoginRequest {
  username: string;
  password: string;
  role: 'reader' | 'department_admin' | 'system_admin';
}

interface LoginResponse {
  token: string;
  user: {
    id: string;
    name: string;
    departmentId: string;
    role: string;
  };
}
```

### 5.2 研讨间接口

```typescript
// GET /api/rooms
interface RoomListResponse {
  rooms: Array<{
    id: string;
    name: string;
    capacity: number;
    location: string;
    equipment: string[];
    status: 'available' | 'maintenance';
  }>;
}

// GET /api/rooms/:id/schedule?date=YYYY-MM-DD
interface ScheduleResponse {
  roomId: string;
  date: string;
  slots: Array<{
    id: string;
    startTime: string;
    endTime: string;
    status: 'available' | 'booked' | 'maintenance';
    bookingId?: string;
    userId?: string;
    userName?: string;
    isMerged?: boolean;
  }>;
}

// POST /api/rooms/:id/book
interface BookRequest {
  date: string;
  slots: string[]; // slot ids
}

interface BookResponse {
  bookingId: string;
  mergedSlots: Array<{
    startTime: string;
    endTime: string;
  }>;
  quotaDeducted: number;
  remainingQuota: number;
}

// DELETE /api/bookings/:id
interface CancelBookingResponse {
  success: boolean;
  refundedQuota: number;
  remainingQuota: number;
  splitBookings?: string[];
}
```

### 5.3 额度接口

```typescript
// GET /api/quota/:departmentId
interface QuotaResponse {
  departmentId: string;
  departmentName: string;
  totalQuota: number;
  usedQuota: number;
  remainingQuota: number;
  period: string; // e.g., '2024-01'
}

// POST /api/quota/:departmentId/allocate
interface AllocateQuotaRequest {
  amount: number;
  period: string;
  reason?: string;
}
```

### 5.4 设备接口

```typescript
// GET /api/equipment
interface EquipmentListResponse {
  equipment: Array<{
    id: string;
    name: string;
    category: string;
    totalQuantity: number;
    availableQuantity: number;
    location: string;
  }>;
}

// POST /api/equipment/:id/borrow
interface BorrowRequest {
  bookingId: string;
  quantity: number;
  expectedReturnDate: string;
}

// POST /api/equipment/:id/return
interface ReturnRequest {
  borrowRecordId: string;
  quantity: number;
  condition: 'good' | 'damaged' | 'lost';
}
```

## 6. 数据模型

### 6.1 ER 图

```mermaid
erDiagram
    DEPARTMENT ||--o{ USER : has
    DEPARTMENT ||--o{ QUOTA_POOL : has
    USER ||--o{ BOOKING : makes
    ROOM ||--o{ BOOKING : has
    BOOKING ||--o{ BOOKING_SLOT : contains
    BOOKING ||--o| BORROW_RECORD : may_have
    EQUIPMENT ||--o{ BORROW_RECORD : has
    BOOKING }o--|| QUOTA_POOL : deducts_from
    
    DEPARTMENT {
        string id PK
        string name
        string code
    }
    
    USER {
        string id PK
        string name
        string username
        string password_hash
        string department_id FK
        string role
        datetime created_at
    }
    
    ROOM {
        string id PK
        string name
        int capacity
        string location
        string equipment_list
        string status
        datetime created_at
    }
    
    BOOKING {
        string id PK
        string user_id FK
        string room_id FK
        string department_id FK
        date booking_date
        time start_time
        time end_time
        int slot_count
        string status
        boolean is_merged
        string merged_from_ids
        int quota_deducted
        datetime created_at
    }
    
    BOOKING_SLOT {
        string id PK
        string booking_id FK
        string room_id FK
        date slot_date
        time start_time
        time end_time
        int sequence
    }
    
    QUOTA_POOL {
        string id PK
        string department_id FK
        string period
        int total_quota
        int used_quota
        int version
        datetime updated_at
    }
    
    EQUIPMENT {
        string id PK
        string name
        string category
        int total_quantity
        int available_quantity
        string location
        datetime created_at
    }
    
    BORROW_RECORD {
        string id PK
        string equipment_id FK
        string booking_id FK
        string user_id FK
        int quantity
        date borrow_date
        date expected_return_date
        date actual_return_date
        string status
        string return_condition
        datetime created_at
    }
```

### 6.2 DDL 语句

```sql
-- 院系表
CREATE TABLE departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 用户表
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  department_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('reader', 'department_admin', 'system_admin')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- 研讨间表
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  location TEXT NOT NULL,
  equipment_list TEXT,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 预约主表
CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  department_id TEXT NOT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  slot_count INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'completed')),
  is_merged BOOLEAN NOT NULL DEFAULT 0,
  merged_from_ids TEXT,
  quota_deducted INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- 预约时段明细表
CREATE TABLE booking_slots (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  slot_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  sequence INTEGER NOT NULL,
  FOREIGN KEY (booking_id) REFERENCES bookings(id),
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);

-- 额度池表（带乐观锁版本号）
CREATE TABLE quota_pool (
  id TEXT PRIMARY KEY,
  department_id TEXT NOT NULL,
  period TEXT NOT NULL,
  total_quota INTEGER NOT NULL DEFAULT 0,
  used_quota INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 0,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  UNIQUE(department_id, period)
);

-- 设备表
CREATE TABLE equipment (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  total_quantity INTEGER NOT NULL DEFAULT 0,
  available_quantity INTEGER NOT NULL DEFAULT 0,
  location TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 设备借用记录表
CREATE TABLE borrow_records (
  id TEXT PRIMARY KEY,
  equipment_id TEXT NOT NULL,
  booking_id TEXT,
  user_id TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  borrow_date DATE NOT NULL,
  expected_return_date DATE,
  actual_return_date DATE,
  status TEXT NOT NULL DEFAULT 'borrowed' CHECK (status IN ('borrowed', 'returned', 'overdue', 'lost')),
  return_condition TEXT CHECK (return_condition IN ('good', 'damaged', 'lost')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (equipment_id) REFERENCES equipment(id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 分布式锁表
CREATE TABLE distributed_locks (
  lock_key TEXT PRIMARY KEY,
  holder_id TEXT NOT NULL,
  acquired_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL
);

-- 索引
CREATE INDEX idx_bookings_user ON bookings(user_id);
CREATE INDEX idx_bookings_room_date ON bookings(room_id, booking_date);
CREATE INDEX idx_bookings_department ON bookings(department_id);
CREATE INDEX idx_booking_slots_room_date ON booking_slots(room_id, slot_date);
CREATE INDEX idx_quota_pool_department_period ON quota_pool(department_id, period);
CREATE INDEX idx_borrow_records_equipment ON borrow_records(equipment_id);
CREATE INDEX idx_borrow_records_user ON borrow_records(user_id);
```

### 6.3 初始化 Mock 数据

```typescript
// 院系数据
const departments = [
  { id: 'dept_001', name: '计算机学院', code: 'CS' },
  { id: 'dept_002', name: '电子信息学院', code: 'EE' },
  { id: 'dept_003', name: '经济管理学院', code: 'EM' },
  { id: 'dept_004', name: '人文学院', code: 'HU' },
];

// 用户数据
const users = [
  { id: 'user_001', name: '张三', username: 'zhangsan', password: '123456', departmentId: 'dept_001', role: 'reader' },
  { id: 'user_002', name: '李四', username: 'lisi', password: '123456', departmentId: 'dept_001', role: 'reader' },
  { id: 'user_003', name: '王院长', username: 'dept_admin', password: 'admin123', departmentId: 'dept_001', role: 'department_admin' },
  { id: 'user_004', name: '系统管理员', username: 'admin', password: 'admin123', departmentId: 'dept_001', role: 'system_admin' },
];

// 研讨间数据
const rooms = [
  { id: 'room_001', name: '智慧研讨间A101', capacity: 8, location: '图书馆1楼A区', equipment: ['投影仪', '白板', '视频会议系统'] },
  { id: 'room_002', name: '创意研讨间A102', capacity: 6, location: '图书馆1楼A区', equipment: ['投影仪', '白板', '可移动桌椅'] },
  { id: 'room_003', name: '静谧研讨间B201', capacity: 4, location: '图书馆2楼B区', equipment: ['电视', '白板'] },
  { id: 'room_004', name: '协作研讨间B202', capacity: 12, location: '图书馆2楼B区', equipment: ['投影仪', '白板', '视频会议系统', '录播设备'] },
  { id: 'room_005', name: '小型研讨间C301', capacity: 2, location: '图书馆3楼C区', equipment: ['电视'] },
];

// 额度数据
const quotaPool = [
  { departmentId: 'dept_001', period: '2024-01', totalQuota: 100 },
  { departmentId: 'dept_002', period: '2024-01', totalQuota: 80 },
  { departmentId: 'dept_003', period: '2024-01', totalQuota: 60 },
  { departmentId: 'dept_004', period: '2024-01', totalQuota: 50 },
];

// 设备数据
const equipment = [
  { id: 'equip_001', name: '便携式投影仪', category: '投影设备', totalQuantity: 10, location: '设备借还处' },
  { id: 'equip_002', name: '笔记本电脑', category: '电子设备', totalQuantity: 20, location: '设备借还处' },
  { id: 'equip_003', name: '无线麦克风', category: '音频设备', totalQuantity: 15, location: '设备借还处' },
  { id: 'equip_004', name: '白板笔套装', category: '文具', totalQuantity: 50, location: '设备借还处' },
  { id: 'equip_005', name: '激光翻页笔', category: '电子设备', totalQuantity: 20, location: '设备借还处' },
];
```

## 7. 核心算法实现

### 7.1 时段合并算法

```typescript
interface TimeSlot {
  id: string;
  startTime: string; // HH:mm format
  endTime: string;
  isBooked: boolean;
  bookingId?: string;
}

function mergeAdjacentBookings(
  newSlot: TimeSlot,
  existingBookings: TimeSlot[]
): { merged: boolean; mergedSlots: TimeSlot[] } {
  const allSlots = [...existingBookings, newSlot].sort((a, b) => 
    a.startTime.localeCompare(b.startTime)
  );
  
  const result: TimeSlot[] = [];
  let isMerged = false;
  let currentMerge: TimeSlot | null = null;
  
  for (const slot of allSlots) {
    if (!slot.isBooked && slot.id !== newSlot.id) {
      if (currentMerge) {
        result.push(currentMerge);
        currentMerge = null;
      }
      continue;
    }
    
    if (!currentMerge) {
      currentMerge = { ...slot };
    } else {
      if (currentMerge.endTime === slot.startTime) {
        currentMerge.endTime = slot.endTime;
        currentMerge.bookingId = slot.bookingId || currentMerge.bookingId;
        isMerged = true;
      } else {
        result.push(currentMerge);
        currentMerge = { ...slot };
      }
    }
  }
  
  if (currentMerge) {
    result.push(currentMerge);
  }
  
  return { merged: isMerged, mergedSlots: result };
}
```

### 7.2 时段拆分算法

```typescript
function splitBookingOnCancellation(
  bookingId: string,
  allBookings: TimeSlot[]
): { remainingSlots: TimeSlot[]; refundSlots: TimeSlot[] } {
  const bookingSlots = allBookings.filter(s => s.bookingId === bookingId);
  
  if (bookingSlots.length <= 1) {
    return {
      remainingSlots: [],
      refundSlots: bookingSlots
    };
  }
  
  const sortedSlots = [...bookingSlots].sort((a, b) => 
    a.startTime.localeCompare(b.startTime)
  );
  
  const refundSlots: TimeSlot[] = [sortedSlots[0]];
  const remainingSlots: TimeSlot[] = [];
  
  for (let i = 1; i < sortedSlots.length; i++) {
    const prevSlot = sortedSlots[i - 1];
    const currSlot = sortedSlots[i];
    
    if (prevSlot.endTime === currSlot.startTime) {
      remainingSlots.push(currSlot);
    } else {
      refundSlots.push(currSlot);
    }
  }
  
  return { remainingSlots, refundSlots };
}
```

### 7.3 分布式锁实现

```typescript
class DistributedLock {
  private locks: Map<string, { holderId: string; expiresAt: Date }> = new Map();
  
  async acquire(
    lockKey: string,
    holderId: string,
    timeoutMs: number = 30000,
    retryCount: number = 3
  ): Promise<boolean> {
    for (let i = 0; i < retryCount; i++) {
      const now = new Date();
      const existing = this.locks.get(lockKey);
      
      if (!existing || existing.expiresAt < now) {
        this.locks.set(lockKey, {
          holderId,
          expiresAt: new Date(now.getTime() + timeoutMs)
        });
        return true;
      }
      
      if (existing.holderId === holderId) {
        existing.expiresAt = new Date(now.getTime() + timeoutMs);
        return true;
      }
      
      await new Promise(resolve => setTimeout(resolve, 100 * (i + 1)));
    }
    
    return false;
  }
  
  async release(lockKey: string, holderId: string): Promise<boolean> {
    const existing = this.locks.get(lockKey);
    
    if (existing && existing.holderId === holderId) {
      this.locks.delete(lockKey);
      return true;
    }
    
    return false;
  }
}
```

### 7.4 乐观锁额度扣减

```typescript
async function deductQuotaWithOptimisticLock(
  departmentId: string,
  period: string,
  amount: number,
  lock: DistributedLock
): Promise<{ success: boolean; remainingQuota: number }> {
  const lockKey = `quota:${departmentId}:${period}`;
  const holderId = `holder_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const lockAcquired = await lock.acquire(lockKey, holderId);
  if (!lockAcquired) {
    return { success: false, remainingQuota: -1 };
  }
  
  try {
    const quota = await getQuotaPool(departmentId, period);
    
    if (!quota) {
      return { success: false, remainingQuota: -1 };
    }
    
    const newUsed = quota.usedQuota + amount;
    if (newUsed > quota.totalQuota) {
      return { success: false, remainingQuota: quota.totalQuota - quota.usedQuota };
    }
    
    const updated = await updateQuotaPool(
      departmentId,
      period,
      newUsed,
      quota.version
    );
    
    if (!updated) {
      return { success: false, remainingQuota: -1 };
    }
    
    return {
      success: true,
      remainingQuota: quota.totalQuota - newUsed
    };
  } finally {
    await lock.release(lockKey, holderId);
  }
}
```
