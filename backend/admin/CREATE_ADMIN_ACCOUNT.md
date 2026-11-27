# 🔐 Create Your First Admin Account

Welcome to VoxNexa! Before you can manage your store, you need to create an admin account.

---

## 📋 Prerequisites

Make sure your project is running:

1. **Backend server** is running on: http://localhost:8000
2. **Frontend server** is running at the URL shown in its terminal (normally http://localhost:5173).

**Not running yet?** Open a terminal and run:
```powershell
.\start-dev.ps1
```

---

## 🚀 Method 1: Using the Admin Panel (Easiest)

### Step 1: Open the Admin Panel

The frontend is normally available at:
```
http://localhost:5173/admin.html
```

### Step 2: You'll See the Setup Screen

The page will show:
- **Message**: "No admin exists yet. Set up the master admin."
- **Button**: "Set up Master Admin"

### Step 3: Click "Set up Master Admin"

The login form will change to a setup form.

### Step 4: Fill in Your Details

Enter the following information:

**Full Name:**
```
Example: John Doe
Your actual name (shown in admin panel)
```

**Email:**
```
Example: admin@voxnexa.com
This will be your login username
Can be any email format
```

**Password:**
```
Minimum 8 characters
Choose a strong password
You'll use this to log in
```

### Step 5: Click "Create Admin"

Click the blue "Create Admin" button.

### Step 6: Success! 🎉

- You'll see a success message
- You're automatically logged in
- The admin dashboard will load
- You can now manage your store!

---

## 🖥️ Method 2: Using Command Line (Advanced)

If you prefer using terminal:

### Step 1: Open Terminal

Open PowerShell or Command Prompt

### Step 2: Navigate to Backend

```powershell
cd backend
```

### Step 3: Run the Admin Creation Script

```powershell
.\.venv\Scripts\python.exe admin/create_admin.py
```

### Step 4: Follow the Prompts

The script asks for the email and password, then the admin name:

```
Enter admin email: admin@voxnexa.com
Enter admin password: ********
Admin name [VoxNexa Administrator]: John Doe
```

Type your details and press Enter after each. The password is entered without
being displayed and must be at least 8 characters and no more than 72 UTF-8
bytes.

### Step 5: Success!

You'll see:
```
Admin account created for admin@voxnexa.com
```

### Step 6: Log In

Now go to: http://localhost:5173/admin.html

Enter your email and password, then click "Sign In"

---

## ✅ What Happens Next?

After creating your admin account:

1. **First Login**: You're automatically logged in (Method 1) or need to sign in (Method 2)
2. **Dashboard Loads**: You'll see the admin dashboard with analytics
3. **Start Managing**: You can now:
   - Add products
   - Process orders
   - View customers
   - Manage inventory

---

## 🔑 Important Notes

### For First-Time Users:

- ✅ **Only ONE admin account** needs to be created this way
- ✅ This is the **master admin** with full access
- ✅ You can create additional admins later if needed
- ✅ Keep your password secure - this controls your entire store

### Your Login Credentials:

Remember what you entered:
- **Email**: ________________
- **Password**: ________________

You'll use these every time you access the admin panel.

---

## 🛠️ Troubleshooting

### "Admin setup not available" error?

**Problem**: An admin already exists in the database.

**Solution**: 
1. Try logging in with existing credentials
2. OR check if admin exists:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe admin/list_admins.py
   ```

### Can't access admin.html?

**Problem**: Frontend server not running.

**Solution**:
```powershell
cd frontend
npm run dev
```

### Backend errors?

**Problem**: Backend server not running.

**Solution**:
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --reload
```

### Forgot your password?

**Solution**: Reset using this script:
```powershell
cd backend
.\.venv\Scripts\python.exe admin/reset_admin_password.py
```

---

## 🎯 Quick Start Summary

For absolute beginners, here's the fastest path:

1. ✅ Make sure servers are running: `.\start-dev.ps1`
2. ✅ Open browser: http://localhost:5173/admin.html
3. ✅ Click "Set up Master Admin"
4. ✅ Enter your name, email, and password (min 8 characters)
5. ✅ Click "Create Admin"
6. ✅ Done! Start managing your store

**That's it!** You're now ready to use the VoxNexa admin panel.

---

## 📚 What's Next?

After creating your admin account, see the [project README](../../README.md)
for the rest of the project documentation.

Enjoy managing your VoxNexa! 🚀

---

## 🔧 Managing Admin Accounts

After you've created your admin account, you might need to manage it. Here are useful admin management scripts:

### 📋 List All Admin Accounts

To see all existing admin accounts:

```powershell
cd backend
.\.venv\Scripts\python.exe admin/list_admins.py
```

**Output Example:**
```
Admin accounts: 2
- John Doe <admin@voxnexa.com>
- Jane Smith <admin@gmail.com>
```

---

### 🔑 Reset Admin Password

If you forgot your admin password:

**Step 1:** Run the reset script
```powershell
cd backend
.\.venv\Scripts\python.exe admin/reset_admin_password.py
```

**Step 2:** Follow the prompts
```
Enter admin email: admin@voxnexa.com
Enter new password: ********
Confirm new password: ********
```

**Step 3:** Done!
```
✓ Password updated for admin@voxnexa.com
```

Now you can log in with your new password.

---

### 🗑️ Delete Admin Accounts

If you need to remove admin accounts:

**Step 1:** Run the delete script
```powershell
cd backend
.\.venv\Scripts\python.exe admin/delete_admin.py
```

**Step 2:** Choose an option
```
🔧 VoxNexa Admin Account Manager
========================================
1. Delete specific admin account
2. Delete ALL admin accounts
3. Cancel
========================================
Enter your choice (1-3):
```

**Option 1 - Delete Specific Admin:**
- Enter `1`
- Type the admin email you want to delete
- Type `yes` to confirm
- Done! That admin is removed

**Option 2 - Delete ALL Admins:**
- Enter `2`
- The script shows all admins
- Type `DELETE ALL` to confirm (must be exact)
- Done! All admins are removed
- You'll need to create a new admin from scratch

**Option 3 - Cancel:**
- Enter `3` to exit without changes

---

### ⚠️ Important Notes

**About Deleting ALL Admins:**
- This removes every admin account from your database
- You cannot undo this action
- After deletion, visit the frontend URL shown in its terminal (normally http://localhost:5173/admin.html) to create a new master admin
- Your products, orders, and customer data are **NOT affected** - only admin accounts are deleted

**About Deleting Specific Admin:**
- Only removes one admin account
- Other admins can still log in normally
- Cannot be undone - you'll need to recreate the account if needed

**About Password Reset:**
- Works for any existing admin email
- Old password is NOT required
- Changes take effect immediately
- You can log in right away with the new password

---

## 📂 Admin Management Scripts and Reference Location

All admin management scripts and this account-creation reference are in the
`backend/admin/` folder:

```
backend/admin/
├── create_admin.py       # Create new admin account
├── list_admins.py        # List all admins
├── delete_admin.py       # Delete admin accounts
├── reset_admin_password.py  # Reset admin password
└── CREATE_ADMIN_ACCOUNT.md  # Account creation and management guide
```

These scripts help you maintain complete control over admin access to your VoxNexa! 🎉

