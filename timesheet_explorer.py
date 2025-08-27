#!/usr/bin/env python3
"""
Harvest Timesheet API Explorer
Focus on timesheet-related endpoints that developers typically need.
"""

import requests
import json
from datetime import datetime, timedelta

# Configuration - Update these with your actual values
ACCOUNT_ID = "1142495"
ACCESS_TOKEN = "3812986.pt.C6M01YfSm7ntGybNkf80tiypW2ovfdS3IDZ1QPSJBG8ij36GqMNw-fywNyE_K46Wm3mb6mQfrL7DoowEUl8KAQ"
BASE_URL = "https://api.harvestapp.com/v2"

HEADERS = {
    "Harvest-Account-ID": ACCOUNT_ID,
    "Authorization": f"Bearer {ACCESS_TOKEN}",
    "User-Agent": "Harvest Timesheet Explorer"
}

def make_request(endpoint, method="GET", data=None):
    """Make a request to the Harvest API."""
    url = f"{BASE_URL}{endpoint}"
    
    try:
        if method == "GET":
            response = requests.get(url, headers=HEADERS)
        elif method == "POST":
            response = requests.post(url, headers=HEADERS, json=data)
        elif method == "PATCH":
            response = requests.patch(url, headers=HEADERS, json=data)
        elif method == "DELETE":
            response = requests.delete(url, headers=HEADERS)
        
        return response
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return None

def explore_timesheet_endpoints():
    """Explore the main timesheet-related endpoints."""
    print("🕐 Exploring Timesheet Endpoints")
    print("=" * 50)
    
    # 1. Get current user info
    print("\n1️⃣  Getting current user information...")
    response = make_request("/users/me")
    if response and response.status_code == 200:
        user_data = response.json()
        print(f"✅ User: {user_data.get('first_name', '')} {user_data.get('last_name', '')}")
        print(f"   Email: {user_data.get('email', '')}")
        print(f"   Role: {user_data.get('roles', [])}")
        user_id = user_data.get('id')
    else:
        print(f"❌ Failed to get user info: {response.status_code if response else 'No response'}")
        return
    
    # 2. Get user's project assignments
    print("\n2️⃣  Getting your project assignments...")
    response = make_request("/users/me/project_assignments")
    if response and response.status_code == 200:
        assignments = response.json().get('project_assignments', [])
        print(f"✅ You have access to {len(assignments)} projects:")
        for assignment in assignments[:5]:  # Show first 5
            project = assignment.get('project', {})
            client = assignment.get('client', {})
            print(f"   • {project.get('name', 'Unknown')} ({client.get('name', 'No client')})")
            
            # Show available tasks for this project
            task_assignments = assignment.get('task_assignments', [])
            if task_assignments:
                print(f"     Tasks: {', '.join([ta.get('task', {}).get('name', '') for ta in task_assignments[:3]])}")
        
        if len(assignments) > 5:
            print(f"   ... and {len(assignments) - 5} more projects")
    else:
        print(f"❌ Failed to get project assignments: {response.status_code if response else 'No response'}")
    
    # 3. Get recent time entries
    print("\n3️⃣  Getting your recent time entries...")
    today = datetime.now()
    week_ago = today - timedelta(days=7)
    
    params = f"?user_id={user_id}&from={week_ago.strftime('%Y-%m-%d')}&to={today.strftime('%Y-%m-%d')}"
    response = make_request(f"/time_entries{params}")
    
    if response and response.status_code == 200:
        time_entries = response.json().get('time_entries', [])
        print(f"✅ Found {len(time_entries)} time entries in the last 7 days:")
        
        total_hours = 0
        for entry in time_entries[:5]:  # Show first 5
            hours = entry.get('hours', 0)
            total_hours += hours
            project_name = entry.get('project', {}).get('name', 'Unknown')
            task_name = entry.get('task', {}).get('name', 'Unknown')
            spent_date = entry.get('spent_date', '')
            notes = entry.get('notes', '')[:50] + "..." if len(entry.get('notes', '')) > 50 else entry.get('notes', '')
            
            print(f"   • {spent_date}: {hours}h on {project_name} ({task_name})")
            if notes:
                print(f"     Notes: {notes}")
        
        print(f"   Total hours: {total_hours}")
        
        if len(time_entries) > 5:
            print(f"   ... and {len(time_entries) - 5} more entries")
    else:
        print(f"❌ Failed to get time entries: {response.status_code if response else 'No response'}")
    
    # 4. Test time entry operations
    print("\n4️⃣  Testing time entry operations...")
    
    # Get a project and task for testing (if available)
    response = make_request("/users/me/project_assignments")
    if response and response.status_code == 200:
        assignments = response.json().get('project_assignments', [])
        if assignments:
            first_assignment = assignments[0]
            project_id = first_assignment.get('project', {}).get('id')
            task_assignments = first_assignment.get('task_assignments', [])
            
            if task_assignments:
                task_id = task_assignments[0].get('task', {}).get('id')
                
                # Test creating a time entry (we'll delete it right after)
                test_entry_data = {
                    "user_id": user_id,
                    "project_id": project_id,
                    "task_id": task_id,
                    "spent_date": datetime.now().strftime('%Y-%m-%d'),
                    "hours": 0.25,  # 15 minutes
                    "notes": "API access test - will be deleted"
                }
                
                print("   Testing CREATE time entry...")
                create_response = make_request("/time_entries", method="POST", data=test_entry_data)
                
                if create_response and create_response.status_code == 201:
                    created_entry = create_response.json()
                    entry_id = created_entry.get('id')
                    print("   ✅ Can CREATE time entries")
                    
                    # Test updating the entry
                    print("   Testing UPDATE time entry...")
                    update_data = {"notes": "Updated via API test"}
                    update_response = make_request(f"/time_entries/{entry_id}", method="PATCH", data=update_data)
                    
                    if update_response and update_response.status_code == 200:
                        print("   ✅ Can UPDATE time entries")
                    else:
                        print(f"   ❌ Cannot UPDATE time entries: {update_response.status_code if update_response else 'No response'}")
                    
                    # Clean up - delete the test entry
                    print("   Cleaning up test entry...")
                    delete_response = make_request(f"/time_entries/{entry_id}", method="DELETE")
                    
                    if delete_response and delete_response.status_code == 200:
                        print("   ✅ Can DELETE time entries")
                    else:
                        print(f"   ❌ Cannot DELETE time entries: {delete_response.status_code if delete_response else 'No response'}")
                
                else:
                    print(f"   ❌ Cannot CREATE time entries: {create_response.status_code if create_response else 'No response'}")
    
    print("\n" + "=" * 50)
    print("🎯 TIMESHEET ACCESS SUMMARY")
    print("=" * 50)
    print("The endpoints you likely have access to as a developer:")
    print("✅ GET /users/me - Your user information")
    print("✅ GET /users/me/project_assignments - Your assigned projects")
    print("✅ GET /time_entries - Read time entries")
    print("✅ POST /time_entries - Create time entries")
    print("✅ PATCH /time_entries/{id} - Update time entries")
    print("✅ DELETE /time_entries/{id} - Delete time entries")
    print("✅ GET /projects - List projects")
    print("✅ GET /tasks - List tasks")

def main():
    if ACCOUNT_ID == "YOUR_ACCOUNT_ID" or ACCESS_TOKEN == "YOUR_ACCESS_TOKEN":
        print("⚠️  Please update your ACCOUNT_ID and ACCESS_TOKEN before running!")
        print("\nTo get your credentials:")
        print("1. Log into your Harvest account")
        print("2. Go to Settings → Integrations → Developer Tools")
        print("3. Create a Personal Access Token")
        print("4. Copy your Account ID and Access Token")
        return
    
    explore_timesheet_endpoints()

if __name__ == "__main__":
    main()
