import initSqlJs, { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, '../../data');
const dbPath = path.join(dataDir, 'library.db');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let SQL: SqlJsStatic;
let db: SqlJsDatabase;
let dbInstance: any = null;

class Statement {
  private sql: string;
  private db: SqlJsDatabase;

  constructor(sql: string, db: SqlJsDatabase) {
    this.sql = sql;
    this.db = db;
  }

  run(...params: any[]): { changes: number; lastInsertRowid: number } {
    try {
      this.db.run(this.sql, params);
      
      const result = this.db.exec('SELECT last_insert_rowid() as id, changes() as changes');
      const row = result[0]?.values[0];
      
      return {
        changes: row ? Number(row[1]) : 0,
        lastInsertRowid: row ? Number(row[0]) : 0
      };
    } catch (e) {
      console.error('SQL Error:', this.sql, params, e);
      throw e;
    }
  }

  get(...params: any[]): any {
    try {
      const stmt = this.db.prepare(this.sql);
      stmt.bind(params);
      
      if (!stmt.step()) {
        stmt.free();
        return undefined;
      }
      
      const row: any = {};
      const columns = stmt.getColumnNames();
      const values = stmt.getAsObject();
      stmt.free();
      
      return values;
    } catch (e) {
      console.error('SQL Error:', this.sql, params, e);
      throw e;
    }
  }

  all(...params: any[]): any[] {
    try {
      const stmt = this.db.prepare(this.sql);
      stmt.bind(params);
      
      const results: any[] = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      
      return results;
    } catch (e) {
      console.error('SQL Error:', this.sql, params, e);
      throw e;
    }
  }
}

class DatabaseWrapper {
  private db: SqlJsDatabase;
  private transactionDepth: number = 0;

  constructor(db: SqlJsDatabase) {
    this.db = db;
  }

  prepare(sql: string): Statement {
    return new Statement(sql, this.db);
  }

  exec(sql: string): void {
    this.db.exec(sql);
  }

  pragma(sql: string): void {
    this.db.exec(`PRAGMA ${sql}`);
  }

  transaction(fn: () => void): () => void {
    return (...args: any[]) => {
      this.db.exec('BEGIN TRANSACTION');
      try {
        fn();
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      }
    };
  }

  prepareTransaction(statements: string[]): (params: any[][]) => void {
    return (paramsArray: any[][]) => {
      this.db.exec('BEGIN TRANSACTION');
      try {
        statements.forEach((sql, i) => {
          const stmt = new Statement(sql, this.db);
          if (paramsArray[i]) {
            stmt.run(...paramsArray[i]);
          }
        });
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      }
    };
  }
}

async function initDatabase(): Promise<void> {
  if (!SQL) {
    const wasmPath = path.join(__dirname, '../../node_modules/sql.js/dist/sql-wasm.wasm');
    SQL = await initSqlJs({
      locateFile: () => wasmPath
    });
  }

  if (fs.existsSync(dbPath)) {
    try {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
      console.log('Database loaded from file');
    } catch (e) {
      console.log('Failed to load database, creating new one:', e);
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
    console.log('New database created');
  }

  dbInstance = new DatabaseWrapper(db);

  dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      department_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('reader', 'department_admin', 'system_admin')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      location TEXT NOT NULL,
      equipment_list TEXT,
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance')),
      open_time TEXT DEFAULT '08:00',
      close_time TEXT DEFAULT '22:00',
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      room_id TEXT NOT NULL,
      room_name TEXT,
      department_id TEXT NOT NULL,
      booking_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      slot_count INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'completed')),
      is_merged BOOLEAN NOT NULL DEFAULT 0,
      merged_from_ids TEXT,
      quota_deducted INTEGER NOT NULL DEFAULT 0,
      purpose TEXT,
      attendees INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS booking_slots (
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

    CREATE TABLE IF NOT EXISTS quota_pool (
      id TEXT PRIMARY KEY,
      department_id TEXT NOT NULL,
      department_name TEXT,
      period TEXT NOT NULL,
      total_quota INTEGER NOT NULL DEFAULT 0,
      used_quota INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (department_id) REFERENCES departments(id),
      UNIQUE(department_id, period)
    );

    CREATE TABLE IF NOT EXISTS quota_adjust_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      department_id TEXT NOT NULL,
      adjust_amount INTEGER NOT NULL,
      reason TEXT,
      operator_id TEXT,
      operator_name TEXT,
      adjust_date DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS equipment (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      total_quantity INTEGER NOT NULL DEFAULT 0,
      available_quantity INTEGER NOT NULL DEFAULT 0,
      location TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'available',
      current_borrower TEXT,
      current_borrower_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS borrow_records (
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

    CREATE TABLE IF NOT EXISTS distributed_locks (
      lock_key TEXT PRIMARY KEY,
      holder_id TEXT NOT NULL,
      acquired_at DATETIME NOT NULL,
      expires_at DATETIME NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_room_date ON bookings(room_id, booking_date);
    CREATE INDEX IF NOT EXISTS idx_bookings_department ON bookings(department_id);
    CREATE INDEX IF NOT EXISTS idx_booking_slots_room_date ON booking_slots(room_id, slot_date);
    CREATE INDEX IF NOT EXISTS idx_quota_pool_department_period ON quota_pool(department_id, period);
    CREATE INDEX IF NOT EXISTS idx_borrow_records_equipment ON borrow_records(equipment_id);
    CREATE INDEX IF NOT EXISTS idx_borrow_records_user ON borrow_records(user_id);
  `);

  seedInitialData();
  saveDatabase();
}

function seedInitialData(): void {
  const deptCount = dbInstance.prepare('SELECT COUNT(*) as count FROM departments').get() as { count: number };
  if (deptCount.count > 0) return;

  const departments = [
    { id: 'dept_001', name: '计算机学院', code: 'CS' },
    { id: 'dept_002', name: '电子信息学院', code: 'EE' },
    { id: 'dept_003', name: '经济管理学院', code: 'EM' },
    { id: 'dept_004', name: '人文学院', code: 'HU' },
  ];

  const insertDept = dbInstance.prepare('INSERT INTO departments (id, name, code) VALUES (?, ?, ?)');
  departments.forEach(d => insertDept.run(d.id, d.name, d.code));

  const users = [
    { id: 'user_001', name: '张三', username: 'zhangsan', password: '123456', departmentId: 'dept_001', role: 'reader' },
    { id: 'user_002', name: '李四', username: 'lisi', password: '123456', departmentId: 'dept_001', role: 'reader' },
    { id: 'user_003', name: '王院长', username: 'dept_admin', password: 'admin123', departmentId: 'dept_001', role: 'department_admin' },
    { id: 'user_004', name: '系统管理员', username: 'admin', password: 'admin123', departmentId: 'dept_001', role: 'system_admin' },
  ];

  const insertUser = dbInstance.prepare('INSERT INTO users (id, name, username, password_hash, department_id, role) VALUES (?, ?, ?, ?, ?, ?)');
  users.forEach(u => {
    const hash = bcrypt.hashSync(u.password, 10);
    insertUser.run(u.id, u.name, u.username, hash, u.departmentId, u.role);
  });

  const rooms = [
    { id: 'room_001', name: '智慧研讨间A101', capacity: 8, location: '图书馆1楼A区', equipment: JSON.stringify(['投影仪', '白板', '视频会议']), openTime: '08:00', closeTime: '22:00', description: '配备高清投影仪和视频会议系统' },
    { id: 'room_002', name: '创意研讨间A102', capacity: 6, location: '图书馆1楼A区', equipment: JSON.stringify(['投影仪', '白板', '音响']), openTime: '08:00', closeTime: '22:00', description: '适合小组讨论和头脑风暴' },
    { id: 'room_003', name: '静谧研讨间B201', capacity: 4, location: '图书馆2楼B区', equipment: JSON.stringify(['白板']), openTime: '09:00', closeTime: '21:00', description: '安静的小型研讨空间' },
    { id: 'room_004', name: '协作研讨间B202', capacity: 12, location: '图书馆2楼B区', equipment: JSON.stringify(['投影仪', '白板', '视频会议', '音响']), openTime: '08:00', closeTime: '22:00', description: '大型研讨间，可容纳12人' },
    { id: 'room_005', name: '小型研讨间C301', capacity: 2, location: '图书馆3楼C区', equipment: JSON.stringify([]), openTime: '09:00', closeTime: '21:00', description: '双人研讨间，适合一对一交流' },
  ];

  const insertRoom = dbInstance.prepare('INSERT INTO rooms (id, name, capacity, location, equipment_list, status, open_time, close_time, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  rooms.forEach(r => insertRoom.run(r.id, r.name, r.capacity, r.location, r.equipment, 'available', r.openTime, r.closeTime, r.description));

  const currentPeriod = new Date().toISOString().slice(0, 7);
  const quotaPool = [
    { departmentId: 'dept_001', departmentName: '计算机学院', period: currentPeriod, totalQuota: 100 },
    { departmentId: 'dept_002', departmentName: '电子信息学院', period: currentPeriod, totalQuota: 80 },
    { departmentId: 'dept_003', departmentName: '经济管理学院', period: currentPeriod, totalQuota: 60 },
    { departmentId: 'dept_004', departmentName: '人文学院', period: currentPeriod, totalQuota: 50 },
  ];

  const insertQuota = dbInstance.prepare('INSERT INTO quota_pool (id, department_id, department_name, period, total_quota, used_quota, version) VALUES (?, ?, ?, ?, ?, 0, 0)');
  quotaPool.forEach(q => insertQuota.run(`quota_${q.departmentId}_${q.period}`, q.departmentId, q.departmentName, q.period, q.totalQuota));

  const equipmentList = [
    { id: 'equip_001', name: '便携式投影仪', category: '显示设备', totalQuantity: 10, location: '设备借还处', description: '高清便携投影仪' },
    { id: 'equip_002', name: '无线路由器', category: '网络设备', totalQuantity: 20, location: '设备借还处', description: '便携式5G路由器' },
    { id: 'equip_003', name: '无线麦克风', category: '音频设备', totalQuantity: 15, location: '设备借还处', description: '高品质无线麦克风' },
    { id: 'equip_004', name: '白板笔套装', category: '文具', totalQuantity: 50, location: '设备借还处', description: '多色白板笔' },
    { id: 'equip_005', name: '激光翻页笔', category: '电子设备', totalQuantity: 20, location: '设备借还处', description: '多功能激光翻页笔' },
    { id: 'equip_006', name: '蓝牙耳机', category: '音频设备', totalQuantity: 25, location: '设备借还处', description: '主动降噪蓝牙耳机' },
  ];

  const insertEquip = dbInstance.prepare('INSERT INTO equipment (id, name, category, total_quantity, available_quantity, location, description, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  equipmentList.forEach(e => insertEquip.run(e.id, e.name, e.category, e.totalQuantity, e.totalQuantity, e.location, e.description, 'available'));
}

function saveDatabase(): void {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (e) {
    console.error('Failed to save database:', e);
  }
}

setInterval(() => {
  if (db) {
    saveDatabase();
  }
}, 30000);

process.on('SIGINT', () => {
  saveDatabase();
  process.exit(0);
});

await initDatabase();

export default dbInstance;
