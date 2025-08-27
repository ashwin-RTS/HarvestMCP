#!/usr/bin/env python3
"""
Script to test Harvest API access and discover available endpoints.
Replace YOUR_ACCOUNT_ID and YOUR_ACCESS_TOKEN with your actual credentials.
"""

import requests
import json
from datetime import datetime

# Configuration - Replace with your actual values
ACCOUNT_ID = "1142495"  # Your Harvest account ID
ACCESS_TOKEN = "3812986.pt.C6M01YfSm7ntGybNkf80tiypW2ovfdS3IDZ1QPSJBG8ij36GqMNw-fywNyE_K46Wm3mb6mQfrL7DoowEUl8KAQ"  # Your Personal Access Token

BASE_URL = "https://api.harvestapp.com/v2"

# Headers required for all requests
HEADERS = {
    "Harvest-Account-ID": ACCOUNT_ID,
    "Authorization": f"Bearer {ACCESS_TOKEN}",
    "User-Agent": "Harvest API Test Script"
}

def test_endpoint(endpoint_name, endpoint_url):
    """Test a specific endpoint and return the result."""
    try:
        response = requests.get(f"{BASE_URL}{endpoint_url}", headers=HEADERS)
        
        if response.status_code == 200:
            return f"✅ {endpoint_name}: Access granted"
        elif response.status_code == 401:
            return f"❌ {endpoint_name}: Unauthorized (check credentials)"
        elif response.status_code == 403:
            return f"🚫 {endpoint_name}: Forbidden (insufficient permissions)"
        elif response.status_code == 404:
            return f"❓ {endpoint_name}: Not found or not available"
        else:
            return f"⚠️  {endpoint_name}: HTTP {response.status_code} - {response.text[:100]}"
            
    except requests.exceptions.RequestException as e:
        return f"🔌 {endpoint_name}: Connection error - {str(e)}"

def main():
    """Test access to various Harvest API endpoints."""
    print("🔍 Testing Harvest API Access...")
    print(f"Account ID: {ACCOUNT_ID}")
    print(f"Timestamp: {datetime.now().isoformat()}")
    print("-" * 60)
    
    # Core endpoints to test
    endpoints_to_test = [
        # Authentication & User Info
        ("Current User", "/users/me"),
        ("Company Info", "/company"),
        
        # Timesheet-related (most important for developers)
        ("Time Entries", "/time_entries"),
        ("Projects", "/projects"),
        ("Tasks", "/tasks"),
        ("Users", "/users"),
        ("User Project Assignments", "/users/me/project_assignments"),
        
        # Client & Company
        ("Clients", "/clients"),
        ("Roles", "/roles"),
        
        # Invoicing (may be restricted)
        ("Invoices", "/invoices"),
        ("Estimates", "/estimates"),
        
        # Expenses
        ("Expenses", "/expenses"),
        ("Expense Categories", "/expense_categories"),
        
        # Reports (may be restricted)
        ("Time Reports", "/reports/time"),
        ("Expense Reports", "/reports/expenses"),
        ("Project Budget Report", "/reports/project_budget"),
    ]
    
    results = []
    for name, url in endpoints_to_test:
        result = test_endpoint(name, url)
        results.append(result)
        print(result)
    
    print("\n" + "=" * 60)
    print("📋 SUMMARY")
    print("=" * 60)
    
    accessible = [r for r in results if r.startswith("✅")]
    forbidden = [r for r in results if r.startswith("🚫")]
    unauthorized = [r for r in results if r.startswith("❌")]
    
    print(f"✅ Accessible endpoints: {len(accessible)}")
    print(f"🚫 Forbidden endpoints: {len(forbidden)}")
    print(f"❌ Unauthorized endpoints: {len(unauthorized)}")
    
    if accessible:
        print("\n🎉 You have access to these endpoints:")
        for endpoint in accessible:
            print(f"  {endpoint}")
    
    if forbidden:
        print("\n🚫 These endpoints require higher permissions:")
        for endpoint in forbidden:
            print(f"  {endpoint}")

if __name__ == "__main__":
    print("⚠️  IMPORTANT: Update ACCOUNT_ID and ACCESS_TOKEN before running!")
    print("You can find these in your Harvest account settings.")
    print()
    
    if ACCOUNT_ID == "YOUR_ACCOUNT_ID" or ACCESS_TOKEN == "YOUR_ACCESS_TOKEN":
        print("❌ Please update your credentials in the script before running.")
        print("\nTo get your credentials:")
        print("1. Go to your Harvest account settings")
        print("2. Navigate to 'Integrations' → 'Developer Tools'")
        print("3. Create a Personal Access Token")
        print("4. Note your Account ID from the same page")
    else:
        main()
