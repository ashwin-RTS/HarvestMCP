#!/usr/bin/env python3
"""
Simple Harvest API Endpoint Discovery
A minimal script to quickly check which endpoints you can access.
"""

import requests
import sys

def check_harvest_access(account_id, access_token):
    """Check access to key Harvest endpoints."""
    
    base_url = "https://api.harvestapp.com/v2"
    headers = {
        "Harvest-Account-ID": account_id,
        "Authorization": f"Bearer {access_token}",
        "User-Agent": "Harvest Access Checker"
    }
    
    # Essential endpoints for timesheet applications
    endpoints = [
        ("👤 Current User", "/users/me"),
        ("📋 Your Projects", "/users/me/project_assignments"),
        ("⏰ Time Entries", "/time_entries"),
        ("🏢 Company Info", "/company"),
        ("👥 Users", "/users"),
        ("📊 Projects", "/projects"),
        ("📝 Tasks", "/tasks"),
        ("💰 Invoices", "/invoices"),
        ("📈 Reports", "/reports/time"),
    ]
    
    print("🔍 Checking Harvest API Access...")
    print(f"Account ID: {account_id}")
    print("-" * 50)
    
    accessible_endpoints = []
    restricted_endpoints = []
    
    for name, endpoint in endpoints:
        try:
            response = requests.get(f"{base_url}{endpoint}", headers=headers, timeout=10)
            
            if response.status_code == 200:
                print(f"✅ {name}")
                accessible_endpoints.append((name, endpoint))
            elif response.status_code == 403:
                print(f"🔒 {name} (Restricted)")
                restricted_endpoints.append((name, endpoint))
            elif response.status_code == 401:
                print(f"❌ {name} (Authentication failed)")
            else:
                print(f"⚠️  {name} (HTTP {response.status_code})")
                
        except requests.exceptions.Timeout:
            print(f"⏱️  {name} (Timeout)")
        except requests.exceptions.RequestException as e:
            print(f"🔌 {name} (Connection error)")
    
    print("\n" + "=" * 50)
    print("📊 SUMMARY")
    print("=" * 50)
    
    if accessible_endpoints:
        print(f"✅ You have access to {len(accessible_endpoints)} endpoints:")
        for name, endpoint in accessible_endpoints:
            print(f"   • {endpoint}")
        
        print(f"\n🎯 As a developer, you can typically:")
        if any("time_entries" in ep for _, ep in accessible_endpoints):
            print("   • Create, read, update, delete time entries")
        if any("project_assignments" in ep for _, ep in accessible_endpoints):
            print("   • View your assigned projects and tasks")
        if any("users/me" in ep for _, ep in accessible_endpoints):
            print("   • Access your user profile information")
    
    if restricted_endpoints:
        print(f"\n🔒 {len(restricted_endpoints)} endpoints require higher permissions")
    
    print(f"\n📚 Next steps:")
    print("   1. Use the accessible endpoints to build your timesheet app")
    print("   2. Check the Harvest API docs for detailed parameters")
    print("   3. Implement proper error handling and rate limiting")

def main():
    if len(sys.argv) != 3:
        print("Usage: python3 quick_check.py <ACCOUNT_ID> <ACCESS_TOKEN>")
        print("\nExample:")
        print("python3 quick_check.py 123456 your_access_token_here")
        print("\nGet your credentials from: Settings → Integrations → Developer Tools")
        sys.exit(1)
    
    account_id = sys.argv[1]
    access_token = sys.argv[2]
    
    check_harvest_access(account_id, access_token)

if __name__ == "__main__":
    main()
