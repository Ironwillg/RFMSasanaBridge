# RFMS-Asana Sync Testing Guide

## Testing Without Live APIs

### 1. **In-Memory Testing Mode**
The application uses in-memory storage by default, so all data is temporary and safe for testing:

- **Dashboard**: View stats, connection status, and activities
- **Configuration**: Add API credentials (they won't actually connect without valid keys)
- **Sync Mappings**: Create test mappings between job types and projects
- **Logs**: View sync activities and filter by status

### 2. **Mock Data Testing**
You can test the interface with sample data:

#### Create Test Sync Mappings:
```
Name: "Kitchen Installation Sync"
RFMS Job Type: "kitchen_install"
Asana Project ID: "1234567890"
Asana Project Name: "Kitchen Installations"
Due Date Offset: 2 days
```

#### Create Test Configuration:
```
RFMS API Key: "test_rfms_key_123"
Asana Access Token: "test_asana_token_456"
```

### 3. **API Connection Testing**
- Use the "Test API Connections" button to check connectivity
- Without valid credentials, it will show "Disconnected" status
- This tests the error handling and UI feedback

### 4. **Manual Sync Testing**
- Click "Run Manual Sync" to test the sync workflow
- Without valid APIs, it will fail gracefully and log the error
- Tests the complete sync flow and error handling

### 5. **UI Functionality Testing**
Test all interface features:

#### Dashboard:
- ✅ Status overview cards
- ✅ Recent activity table
- ✅ Quick action buttons
- ✅ Connection status indicators

#### Configuration:
- ✅ API credential forms
- ✅ Settings toggles
- ✅ Save functionality

#### Sync Mappings:
- ✅ Create new mappings
- ✅ Edit existing mappings
- ✅ Enable/disable mappings
- ✅ Delete mappings

#### Logs:
- ✅ Activity filtering
- ✅ Search functionality
- ✅ Status badges
- ✅ Timestamp formatting

### 6. **Real-World Testing Preparation**

When ready for live testing:

1. **Get RFMS API Credentials**:
   - Contact RFMS Client Success Manager
   - Request API access and credentials
   - Note: Requires RFMS MOE API Service installation

2. **Get Asana API Token**:
   - Go to Asana → Settings → Apps → Developer Apps
   - Create Personal Access Token
   - Copy token for configuration

3. **Test with Real Data**:
   - Start with a single job type mapping
   - Monitor the logs for any issues
   - Gradually add more mappings

### 7. **Development Testing**

For developers wanting to test the code:

```bash
# Test API endpoints directly
curl -X GET http://localhost:5000/api/dashboard/stats
curl -X GET http://localhost:5000/api/connection-status
curl -X POST http://localhost:5000/api/sync/test-connections
```

### 8. **Error Scenarios to Test**
- Invalid API credentials
- Network timeouts
- Malformed data
- Missing required fields
- Database connection issues

## Safety Features Built-In

✅ **In-Memory Storage**: No persistent data unless configured
✅ **Graceful Error Handling**: All API failures are caught and logged
✅ **Connection Testing**: Test before running actual syncs
✅ **Manual Sync Control**: No automatic syncing without explicit approval
✅ **Detailed Logging**: Full audit trail of all operations
✅ **Credential Masking**: API keys are hidden in the interface

This allows you to fully test the application's functionality, user interface, and error handling without needing live API access or risking any data corruption.