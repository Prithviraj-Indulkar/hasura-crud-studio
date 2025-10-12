# Backend-Driven CMS with Next.js, Hasura, and PostgreSQL

A sophisticated backend-driven CMS that generates GraphQL operations and dynamic forms from database-stored schemas. Unlike traditional frontend-driven solutions, this system stores meta-schemas in the database and generates complete CRUD interfaces with complex relationships at runtime.

## Key Features

- **Backend-Driven Architecture**: Schema definitions stored in PostgreSQL database
- **Dynamic Form Generation**: Automatic form creation from schemas with validation
- **Complex Relationships**: Support for one-to-one, one-to-many, many-to-one, and many-to-many relationships
- **GraphQL Operations**: Auto-generated queries and mutations from schema definitions
- **Strapi Design System**: Professional UI components with authentic admin panel aesthetics
- **Real-time Updates**: Forms and operations generated dynamically at runtime
- **Type Safety**: Full TypeScript support throughout the application
- **Media Library**: Complete file storage system with S3 integration and drag & drop uploads
- **File Management**: Advanced media library with folder organization, search, and bulk operations
- **Presigned URL Uploads**: Direct S3 uploads with PUT presigned URLs for optimal performance

## Architecture Overview

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│                 │     │                 │     │                 │
│   PostgreSQL    │────▶│     Hasura      │────▶│    Next.js      │
│  (page_schemas) │     │   (GraphQL)     │     │   (Frontend)    │
│                 │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
         │                                               │
         │                                               │
         └───────────── Schema Definitions ──────────────┘
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL database
- Hasura GraphQL Engine
- Redis (optional, for caching)

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd backend-driven-cms
```

2. Install dependencies:

```bash
npm install --legacy-peer-deps
```

3. Set up environment variables:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your configuration:

```env
HASURA_GRAPHQL_ENDPOINT=http://localhost:8080/v1/graphql
NEXT_PUBLIC_HASURA_GRAPHQL_ENDPOINT=http://localhost:8080/v1/graphql
HASURA_ADMIN_SECRET=your-hasura-admin-secret
REDIS_URL=redis://localhost:6379  # Optional

S3_CDN_URL=https://your-cdn-domain.com
S3_CDN_ROOT_PATH=/media
```

4. Set up AWS S3:

```bash
# Create S3 bucket and configure CORS policy
# Set up IAM user with S3 permissions
# Configure CloudFront distribution (optional)
```

S3 CORS Configuration:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

5. Set up database tables:

```sql
-- Create media and media_folders tables (see Database Schema section)
-- Set up proper indexes for performance
-- Configure Hasura metadata
```

6. Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

### Quick Start

- **Admin Interface**: Visit `/admin` for schema and data management
- **Media Library**: Visit `/admin/media` for file management

## Schema Types

### Component Schema

Represents a single database table with its fields and basic operations:

```json
{
  "name": "features",
  "type": "component",
  "schema_definition": {
    "table": {
      "name": "features",
      "primary_key": "id"
    },
    "fields": [
      {
        "name": "id",
        "type": "uuid",
        "required": true,
        "primary_key": true,
        "auto_generate": true,
        "graphql_type": "ID!"
      },
      {
        "name": "name",
        "type": "text",
        "required": true,
        "graphql_type": "String!",
        "validation": {
          "min_length": 1,
          "max_length": 100
        },
        "ui_config": {
          "widget": "text_input",
          "label": "Feature Name"
        }
      }
    ]
  }
}
```

### Page Schema

Combines multiple components with relationships for complex data structures:

```json
{
  "name": "variant",
  "type": "page",
  "schema_definition": {
    "primary_component": {
      "name": "variant",
      "table": "variants"
    },
    "fields": [...]
  },
  "relationships": [
    {
      "name": "features",
      "type": "one-to-many",
      "source_field": "id",
      "target_component": "variant_feature",
      "target_field": "variant_id",
      "graphql_field": "features"
    }
  ]
}
```

## Core Components

### Schema Management

- **SchemaManager**: Handles CRUD operations for schemas
- **GraphQLGenerator**: Generates GraphQL operations from schemas
- **FormGenerator**: Creates form configurations from schemas
- **CacheManager**: Redis-based caching for performance

### Form Components

- **DynamicSchemaForm**: Main form component that handles schema-based rendering
- **FieldRenderer**: Renders different field types (text, number, boolean, etc.)
- **RelationshipRenderer**: Handles relationship fields
- **Widget Components**: Specialized inputs (CurrencyInput, JsonEditor, etc.)
- **FileUploadWidget**: Advanced file upload with drag & drop, validation, and progress tracking

### Media Library Components

- **MediaLibrary**: Complete media management interface with Strapi design
- **AddAssetModal**: File upload modal with drag & drop and URL upload
- **MediaDetailsModal**: File details and metadata editing interface
- **AddFolderModal**: Folder creation and organization

### Services

- **MediaService**: Complete S3 integration with presigned URL uploads
- **IdGeneratorService**: Unique ID generation for database records
- **CascadingDeleteService**: Handles complex relationship deletions

### API Routes

- `/api/schemas`: Schema CRUD operations
- `/api/forms/[schemaName]`: Form generation and submission
- `/api/media`: Media library operations (list, upload, update, delete)
- `/api/media/[id]`: Individual media file operations
- `/api/media/folders`: Folder management operations
- `/api/media/get-token`: S3 presigned URL generation
- `/api/media/save`: Media metadata saving after S3 upload

## Field Types Supported

- `uuid`: Unique identifiers
- `text`: Text inputs with validation
- `integer`: Whole numbers
- `decimal`: Decimal numbers with precision
- `boolean`: Checkboxes/toggles
- `timestamp`: Date and time pickers
- `enum`: Select dropdowns
- `json`/`jsonb`: JSON editor
- `file`: File upload fields (single or multiple)
- `image`: Image upload with preview
- `document`: Document upload with validation

## Relationship Types

1. **One-to-One**: Direct relationship between two entities
2. **One-to-Many**: Parent entity has multiple children (e.g., variant → features)
3. **Many-to-One**: Multiple entities reference one parent
4. **Many-to-Many**: Junction table relationships (e.g., variants ↔ categories)

## UI Widgets

- `text_input`: Standard text input
- `textarea`: Multi-line text
- `rich_text`: Rich text editor
- `number_input`: Numeric input
- `currency_input`: Currency-formatted input
- `checkbox`: Boolean checkbox
- `toggle`: Toggle switch
- `select`: Dropdown selection
- `datetime_input`: Date and time picker
- `relationship_select`: Related entity selector
- `json_editor`: JSON data editor
- `file_upload`: File upload widget with drag & drop
- `media_picker`: Media library integration widget
- `image_upload`: Image upload with preview

## Validation Rules

```javascript
{
  "validation": {
    "min_length": 1,
    "max_length": 100,
    "pattern": "^[a-zA-Z0-9]+$",
    "min": 0,
    "max": 1000,
    "email": true,
    "url": true,
    "custom_message": "Custom validation message"
  }
}
```

## Performance Optimization

- **Schema Caching**: Redis-based caching with 5-minute TTL
- **Query Optimization**: Indexed JSONB queries
- **Component Memoization**: React.memo for field components
- **Lazy Loading**: Relationship data loaded on demand
- **Direct S3 Uploads**: Files upload directly to S3, bypassing server
- **CDN Integration**: Fast file delivery through CloudFront
- **Image Optimization**: Automatic resizing and compression
- **Presigned URLs**: Secure, temporary upload URLs

## Security Best Practices

- **RBAC Integration**: Role-based access control via Hasura
- **Input Validation**: Client and server-side validation
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Sanitized user inputs
- **File Validation**: Server-side file type and size validation
- **S3 Security**: Proper IAM roles and bucket policies
- **Presigned URL Security**: Time-limited upload URLs
- **CORS Configuration**: Secure cross-origin requests

## Project Structure

```
backend-driven-cms/
├── app/                    # Next.js App Router
│   ├── admin/             # Admin interface
│   │   ├── data/         # Data management pages
│   │   ├── media/        # Media library interface
│   │   └── schemas/      # Schema management
│   ├── api/               # API routes
│   │   ├── data/         # Data CRUD operations
│   │   ├── forms/        # Form operations
│   │   ├── media/        # Media library APIs
│   │   └── schemas/      # Schema operations
│   └── demo/              # Demo pages
├── components/            # React components
│   ├── admin/            # Admin layout components
│   ├── data/             # Data table components
│   ├── forms/            # Form components
│   │   └── widgets/      # Custom form widgets
│   ├── media/            # Media library components
│   └── ui/               # UI components (shadcn/ui)
├── lib/                   # Core libraries
│   ├── cache/            # Caching utilities
│   ├── graphql/          # GraphQL utilities
│   ├── hasura/           # Hasura client
│   ├── schema/           # Schema management
│   ├── services/         # Business logic services
│   └── utils/            # Utility functions
├── hooks/                 # Custom React hooks
└── types/                 # TypeScript definitions
```

## Media Library & File Storage

### Features

- **S3 Integration**: Direct uploads to AWS S3 with presigned URLs
- **Drag & Drop Uploads**: Modern file upload with progress tracking
- **Folder Organization**: Hierarchical folder structure
- **File Management**: Bulk operations, search, and filtering
- **Form Integration**: Seamless file upload widgets for forms
- **Multiple Upload Methods**: From computer or URL
- **File Validation**: Type, size, and security validation

### Database Schema

```sql

CREATE TABLE page_schemas(
    id VARCHAR(16) PRIMARY KEY,
    name VARCHAR(100),
    schema_type VARCHAR(20),
    version VARCHAR(20),
    schema_definition JSONB,
    relationships JSONB,
    ui_schema JSONB,
    generated_operations JSONB,
    description text,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    created_by VARCHAR(16),
    is_active boolean DEFAULT true
);
-- Media table for file storage
CREATE TABLE media (
  id VARCHAR(16) PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_extension VARCHAR(10) NOT NULL,
  size BIGINT NOT NULL,
  s3_url VARCHAR(1000) NOT NULL,
  width INT NULL,
  height INT NULL,
  duration DECIMAL(10,2) NULL,
  alternative_text TEXT NULL,
  caption TEXT NULL,
  folder_id VARCHAR(16) NULL,
  created_by VARCHAR(16) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL
);

-- Media folders table
CREATE TABLE media_folders (
  id VARCHAR(16) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  parent_folder_id VARCHAR(16) NULL,
  path VARCHAR(1000) NOT NULL,
  created_by VARCHAR(16) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### Upload Workflow

1. **Get Presigned URL**: Request signed URL from `/api/media/get-token`
2. **Upload to S3**: Direct PUT upload to S3 using presigned URL
3. **Save Metadata**: Store file information in database via `/api/media/save`

## Development Workflow

1. **Create Schema**: Define your data structure in the database
2. **Generate Operations**: GraphQL operations are auto-generated
3. **Build Forms**: Forms are dynamically created from schemas
4. **Handle Relationships**: Complex data structures managed automatically
5. **Upload Files**: Use media library for file management
6. **Integrate Media**: Add file uploads to forms using widgets

## Troubleshooting

### Common Issues

#### S3 Upload Failures

- **Verify bucket CORS configuration**: Ensure S3 bucket allows PUT requests from your domain
- **Check environment variables**: Ensure all S3-related environment variables are set correctly
- **File size limits**: Ensure files are under the configured size limits (default 100MB)

#### File Preview Issues

- **CDN configuration**: Check `S3_CDN_URL` and `S3_CDN_ROOT_PATH` settings
- **File permissions**: Verify S3 bucket and files have proper public read permissions
- **MIME type detection**: Ensure proper file type detection and handling

#### Database Connection Issues

- **Hasura configuration**: Verify `HASURA_GRAPHQL_ENDPOINT` and `HASURA_ADMIN_SECRET`
- **Database schema**: Ensure media and media_folders tables exist
- **Proper indexes**: Check that database indexes are created for performance

#### Form Integration Issues

- **Widget configuration**: Verify FileUploadWidget is properly configured
- **Validation errors**: Check file type and size validation settings
- **Form submission**: Ensure form handles file uploads correctly

### Debug Mode

Enable debug logging by setting `NODE_ENV=development` in your environment variables.

### Testing Endpoints

- **S3 Configuration Test**: `GET /api/test-s3` - Verify S3 setup
- **Upload Workflow Test**: `POST /api/test-s3-upload` - Test complete upload workflow
- **Media Library**: Visit `/admin/media` to test the interface

### Log Monitoring

- **Browser Console**: Check for detailed error messages and upload progress
- **Network Tab**: Monitor API calls (signed-url, S3 upload, save)
- **Server Logs**: Check for backend errors and database operations
- **S3 Console**: Verify files are uploaded to the correct bucket and path

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

When contributing to the media library:

1. Follow the existing code style and TypeScript patterns
2. Add proper error handling and validation
3. Include tests for new features
4. Update documentation for any new functionality
5. Ensure S3 security best practices are followed

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Hasura for the powerful GraphQL engine
- Next.js team for the excellent framework
