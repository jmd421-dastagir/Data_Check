import { NextResponse } from 'next/server';
import axios from 'axios';

const DATABRICKS_INSTANCE = 'YOUR URL!';
const DATABRICKS_TOKEN = 'Secret';
const SQL_WAREHOUSE_ID = '';
const TABLE_NAME = 'employee';

interface ColumnStat {
  column_name: string;
  total_values: number;
  missing_values: number;
  completeness_percentage: string;
  unique_values: number;
  uniqueness_percentage: string;
  potential_data_types: Record<string, any>;
  sample_values: any[];
  value_length_stats?: Record<string, any>;
  data_quality_issues: Record<string, any>;
}

interface QualityReport {
  summary: {
    total_rows: number;
    error_count: number;
    columns_checked: string[];
    data_quality_score?: string;
    message?: string;
  };
  column_stats?: ColumnStat[];
  column_issues?: Record<string, any>;
}

async function queryDatabricksTable(): Promise<{ columns: string[]; rows: any[][] }> {
  const headers = {
    Authorization: `Bearer ${DATABRICKS_TOKEN}`,
    'Content-Type': 'application/json',
  };

  const submitResponse = await axios.post(
    `${DATABRICKS_INSTANCE}/api/2.0/sql/statements`,
    {
      statement: `SELECT * FROM ${TABLE_NAME} LIMIT 10`,
      warehouse_id: SQL_WAREHOUSE_ID,
    },
    { headers }
  );

  const statementId = submitResponse.data.statement_id;

  let status = 'RUNNING';
  let result: any;

  while (status === 'RUNNING' || status === 'PENDING') {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const res = await axios.get(
      `${DATABRICKS_INSTANCE}/api/2.0/sql/statements/${statementId}`,
      { headers }
    );
    status = res.data.status.state;
    if (status === 'SUCCEEDED') result = res.data;
  }

  const columns = result.manifest.schema.columns.map((col: any) => col.name);
  const rows = result.result.data_array;

  return { columns, rows };
}

function generateQualityReport(columns: string[], rows: any[][]): QualityReport {
  if (!rows.length) {
    return {
      summary: {
        total_rows: 0,
        error_count: 0,
        columns_checked: [],
        message: 'No data found',
      },
      column_issues: {},
    };
  }

  const columnStats: ColumnStat[] = columns.map((col) => {
    const colIndex = columns.indexOf(col);
    const values = rows.map(row => row[colIndex]);
    const totalRows = rows.length;

    // Calculate missing values
    const nullValues = values.filter(v => v === null).length;
    const emptyStrings = values.filter(v => v === '').length;
    const missingValues = nullValues + emptyStrings;

    // Calculate unique values
    const uniqueValues = new Set(values.filter(v => v !== null && v !== ''));
    const uniqueCount = uniqueValues.size;

    // Detect potential data types
    const potentialTypes: Record<string, any> = {};
    const sampleValues = Array.from(new Set(values.slice(0, 5).filter(v => v !== null && v !== '')));

    // Check for emails
    const potentialEmails = values.filter(v =>
      typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
    ).length;
    if (potentialEmails > 0) potentialTypes.email = potentialEmails;

    // Check for phones (assuming XXX-XXXX format)
    const potentialPhones = values.filter(v =>
      typeof v === 'string' && /^\d{3}-\d{4}$/.test(v)
    ).length;
    if (potentialPhones > 0) potentialTypes.phone = potentialPhones;

    // Check for numeric values
    const numericValues = values.filter(v => !isNaN(Number(v))).length;
    if (numericValues > 0) potentialTypes.numeric = numericValues;

    // Calculate value length stats (for string columns)
    const stringValues = values.filter(v => typeof v === 'string');
    if (stringValues.length > 0) {
      const lengths = stringValues.map(v => v.length);
      potentialTypes.string = {
        min_length: Math.min(...lengths),
        max_length: Math.max(...lengths),
        avg_length: lengths.reduce((a, b) => a + b, 0) / lengths.length
      };
    }

    return {
      column_name: col,
      total_values: totalRows,
      missing_values: missingValues,
      completeness_percentage: ((totalRows - missingValues) / totalRows * 100).toFixed(2) + '%',
      unique_values: uniqueCount,
      uniqueness_percentage: (uniqueCount / totalRows * 100).toFixed(2) + '%',
      potential_data_types: potentialTypes,
      sample_values: sampleValues,
      data_quality_issues: {
        null_values: nullValues,
        empty_strings: emptyStrings,
        invalid_emails: col.toLowerCase() === 'email' ?
          values.filter(v => typeof v === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)).length : 0,
        invalid_phones: col.toLowerCase() === 'phone' ?
          values.filter(v => typeof v === 'string' && !/^\d{3}-\d{4}$/.test(v)).length : 0,
        negative_numbers: col.toLowerCase() === 'salary' ?
          values.filter(v => !isNaN(Number(v)) && Number(v) < 0).length : 0
      }
    };
  });

  // Calculate total errors
  const totalErrors = columnStats.reduce((sum, col) => {
    return sum +
      col.data_quality_issues.null_values +
      col.data_quality_issues.empty_strings +
      (col.data_quality_issues.invalid_emails || 0) +
      (col.data_quality_issues.invalid_phones || 0) +
      (col.data_quality_issues.negative_numbers || 0);
  }, 0);

  return {
    summary: {
      total_rows: rows.length,
      error_count: totalErrors,
      columns_checked: columns,
      data_quality_score: ((1 - (totalErrors / (rows.length * columns.length))) * 100).toFixed(2) + '%'
    },
    column_stats: columnStats
  };
}

export async function GET(request: Request) {
  try {
    console.log('Fetching data from Databricks...');
    const { columns, rows } = await queryDatabricksTable();

    const qualityReport = generateQualityReport(columns, rows);

    const response = {
      table: {
        columns,
        rows
      },
      qualityReport
    };

    console.log('Data fetched successfully:', response);
    console.log("table structure ",response.table.rows);
    console.log("table structure ",response.table.columns);
    console.log("quality report ",response.qualityReport.column_stats);
    

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Error fetching data from Databricks:', error.message);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}