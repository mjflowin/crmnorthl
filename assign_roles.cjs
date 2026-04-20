const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || 'https://ygucvezfkdvmfmzgnajq.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function assignRoles() {
  const emails = ['juniorjuninho01@yahoo.com', 'crmnl2026@gmail.com'];
  
  // List users
  const { data: { users }, error: usersError } = await supabase.auth.admin.listUsers();
  
  if (usersError) {
    console.error('Error fetching users:', usersError);
    return;
  }

  for (const email of emails) {
    const user = users.find(u => u.email === email);
    if (!user) {
      console.log(`User ${email} not found. Please log in with this email at least once to create the account.`);
      continue;
    }

    console.log(`Found user ${email} with ID ${user.id}`);
    
    // Assign role
    const { data, error } = await supabase
      .from('user_roles')
      .upsert({ user_id: user.id, role: 'proprietario' }, { onConflict: 'user_id, role' });

    if (error) {
       console.error(`Error assigning role to ${email}:`, error);
    } else {
       console.log(`Role 'proprietario' assigned to ${email} successfully!`);
    }
  }
}

assignRoles();
