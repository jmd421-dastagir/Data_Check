// import { NextRequest } from 'next/server';
// import * as XLSX from 'xlsx';

// export const config = {
//   api: {
//     bodyParser: false,
//   },
// };

// const checkDataQuality = (data: any[]) => {
//   if (!data || data.length === 0) {
//     return {
//       summary: {
//         total_rows: 0,
//         error_count: 0,
//         columns_checked: [],
//         message: 'No data found in the file'
//       },
//       column_issues: {}
//     };
//   }

//   const columnIssues: Record<string, any> = {};
//   const columns = Object.keys(data[0]);
//   let totalErrors = 0;

//   // Initialize issues tracking for each column
//   columns.forEach(col => {
//     columnIssues[col] = {
//       missing_values: 0,
//       na_values: 0,
//       null_values: 0,
//       empty_strings: 0,
//       potential_emails: 0,
//       potential_phones: 0,
//       numeric_values: 0,
//       date_values: 0,
//       unique_values: new Set(),
//       value_lengths: [] as number[],
//       sample_values: new Set() as Set<string | number>
//     };
//   });

//   data.forEach((row, index) => {
//     columns.forEach(col => {
//       const value = row[col];
//       const colStats = columnIssues[col];
      
//       // Collect sample values (up to 5 unique samples)
//       if (colStats.sample_values.size < 5 && value !== undefined && value !== null) {
//         colStats.sample_values.add(value);
//       }

//       // Check for missing/empty values
//       if (value === undefined || value === null) {
//         colStats.null_values++;
//         totalErrors++;
//       } else if (value === 'NA' || value === 'N/A' || value === 'na') {
//         colStats.na_values++;
//         totalErrors++;
//       } else if (typeof value === 'string' && value.trim() === '') {
//         colStats.empty_strings++;
//         totalErrors++;
//       } else {
//         // Check for potential data types
//         const strValue = String(value).trim();
        
//         // Email pattern check
//         if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strValue)) {
//           colStats.potential_emails++;
//         }
        
//         // Phone pattern check (international format friendly)
//         if (/^[\d\s\-()+]{7,20}$/.test(strValue) && strValue.replace(/\D/g, '').length >= 7) {
//           colStats.potential_phones++;
//         }
        
//         // Numeric check
//         if (!isNaN(Number(strValue)) ){
//           colStats.numeric_values++;
//         }
        
//         // Date check (basic pattern)
//         if (/^\d{4}[-\/]\d{2}[-\/]\d{2}$/.test(strValue) || 
//             /^\d{2}[-\/]\d{2}[-\/]\d{4}$/.test(strValue)) {
//           colStats.date_values++;
//         }
        
//         // Track value length for strings
//         if (typeof value === 'string') {
//           colStats.value_lengths.push(value.length);
//         }
        
//         // Track unique values
//         colStats.unique_values.add(strValue);
//       }
//     });
//   });

//   // Calculate statistics for each column
//   const columnStats = columns.map(col => {
//     const issues = columnIssues[col];
//     const totalRows = data.length;
//     const filledValues = totalRows - issues.null_values - issues.na_values - issues.empty_strings;
    
//     // Calculate basic statistics for value lengths
//     let lengthStats = null;
//     if (issues.value_lengths.length > 0) {
//       issues.value_lengths.sort((a:number, b:number) => a - b);
//       const min = issues.value_lengths[0];
//       const max = issues.value_lengths[issues.value_lengths.length - 1];
//       const median = issues.value_lengths[Math.floor(issues.value_lengths.length / 2)];
//       const avg = issues.value_lengths.reduce((a:number, b:number) => a + b, 0) / issues.value_lengths.length;
      
//       lengthStats = { min, max, median, avg };
//     }
    
//     return {
//       column_name: col,
//       total_values: totalRows,
//       missing_values: issues.null_values + issues.na_values + issues.empty_strings,
//       completeness_percentage: ((filledValues / totalRows) * 100).toFixed(2) + '%',
//       unique_values: issues.unique_values.size,
//       uniqueness_percentage: ((issues.unique_values.size / totalRows) * 100).toFixed(2) + '%',
//       potential_data_types: {
//         email: issues.potential_emails,
//         phone: issues.potential_phones,
//         numeric: issues.numeric_values,
//         date: issues.date_values
//       },
//       sample_values: Array.from(issues.sample_values).slice(0, 5),
//       value_length_stats: lengthStats,
//       data_quality_issues: {
//         null_values: issues.null_values,
//         na_values: issues.na_values,
//         empty_strings: issues.empty_strings
//       }
//     };
//   });

//   return {
//     summary: {
//       total_rows: data.length,
//       error_count: totalErrors,
//       columns_checked: columns,
//       data_quality_score: ((1 - (totalErrors / (data.length * columns.length))) * 100).toFixed(2) + '%'
//     },
//     column_stats: columnStats
//   };
// };

// export async function POST(req: NextRequest) {
//   try {
//     const formData = await req.formData();
//     const file = formData.get('file') as File;
//     console.log("file ",file);
    

//     if (!file) {
//       return new Response(JSON.stringify({ error: 'No file uploaded' }), {
//         status: 400,
//         headers: { 'Content-Type': 'application/json' },
//       });
//     }

//     // Read and parse Excel file
//     const arrayBuffer = await file.arrayBuffer();
//     const workbook = XLSX.read(arrayBuffer);
//     const sheetName = workbook.SheetNames[0];
//     const sheet = workbook.Sheets[sheetName];
//     console.log("sheet name ",sheetName);
    
//     const jsonData = XLSX.utils.sheet_to_json(sheet);

//     // Perform data quality checks
//     const qualityReport = checkDataQuality(jsonData);
//     console.log("qulaity  ",qualityReport);
    

//     return new Response(
//       JSON.stringify({ 
//         message: 'Success', 
//         data: jsonData, // Return first 10 rows as sample
//         qualityReport
//       }), 
//       {
//         status: 200,
//         headers: { 'Content-Type': 'application/json' },
//       }
//     );
//   } catch (error) {
//     console.error('Upload error:', error);
//     return new Response(JSON.stringify({ error: 'Upload failed' }), {
//       status: 500,
//       headers: { 'Content-Type': 'application/json' },
//     });
//   }
// }

import { NextRequest } from 'next/server';
import * as XLSX from 'xlsx';

export const config = {
  api: {
    bodyParser: false,
    responseLimit: false,
  },
};


const processInChunks = (sheet: XLSX.WorkSheet, chunkSize = 10000) => {
  const chunks = [];
  
  // Safely get the sheet range
  let range;
  try {
    range = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : null;
  } catch (e) {
    console.error('Error decoding sheet range:', e);
    range = null;
  }

  // If we can't get the range, fall back to sheet_to_json with options
  if (!range) {
    console.warn('No valid range found in sheet, falling back to full sheet processing');
    const jsonData = XLSX.utils.sheet_to_json(sheet, { raw: true });
    // Split into chunks manually
    for (let i = 0; i < jsonData.length; i += chunkSize) {
      chunks.push(jsonData.slice(i, i + chunkSize));
    }
    return chunks;
  }

  // Process rows in chunks using the range
  for (let R = range.s.r; R <= range.e.r; R += chunkSize) {
    const chunkRange = {
      s: { r: R, c: range.s.c },
      e: { r: Math.min(R + chunkSize - 1, range.e.r), c: range.e.c }
    };
    const chunkRef = XLSX.utils.encode_range(chunkRange);
    const chunkSheet = { ...sheet, '!ref': chunkRef };
    const chunkData = XLSX.utils.sheet_to_json(chunkSheet, { raw: true });
    chunks.push(chunkData);
  }
  
  return chunks;
};


const checkDataQuality = (chunks: any[][]) => {
  const columnIssues: Record<string, any> = {};
  let totalRows = 0;
  let totalErrors = 0;
  let columns: string[] = [];

  // Initialize column tracking if we haven't seen columns yet
  const initColumns = (row: any) => {
    columns = Object.keys(row);
    columns.forEach(col => {
      columnIssues[col] = {
        missing_values: 0,
        na_values: 0,
        null_values: 0,
        empty_strings: 0,
        potential_emails: 0,
        potential_phones: 0,
        numeric_values: 0,
        date_values: 0,
        unique_values: new Set(),
        value_lengths: [] as number[],
        sample_values: new Set() as Set<string | number>
      };
    });
  };

  // Process each chunk
  for (const chunk of chunks) {
    for (const row of chunk) {
      if (totalRows === 0 && row) {
        initColumns(row);
      }

      totalRows++;
      
      columns.forEach(col => {
        const value = row[col];
        const colStats = columnIssues[col];
        
        // Collect sample values (up to 5 unique samples)
        if (colStats.sample_values.size < 5 && value !== undefined && value !== null) {
          colStats.sample_values.add(value);
        }

        // Check for missing/empty values
        if (value === undefined || value === null) {
          colStats.null_values++;
          totalErrors++;
        } else if (value === 'NA' || value === 'N/A' || value === 'na') {
          colStats.na_values++;
          totalErrors++;
        } else if (typeof value === 'string' && value.trim() === '') {
          colStats.empty_strings++;
          totalErrors++;
        } else {
          // Check for potential data types
          const strValue = String(value).trim();
          
          // Email pattern check
          if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strValue)) {
            colStats.potential_emails++;
          }
          
          // Phone pattern check
          if (/^[\d\s\-()+]{7,20}$/.test(strValue) && strValue.replace(/\D/g, '').length >= 7) {
            colStats.potential_phones++;
          }
          
          // Numeric check
          if (!isNaN(Number(strValue))) {
            colStats.numeric_values++;
          }
          
          // Date check (basic pattern)
          if (/^\d{4}[-\/]\d{2}[-\/]\d{2}$/.test(strValue) || 
              /^\d{2}[-\/]\d{2}[-\/]\d{4}$/.test(strValue)) {
            colStats.date_values++;
          }
          
          // Track value length for strings
          if (typeof value === 'string') {
            colStats.value_lengths.push(value.length);
          }
          
          // Track unique values
          colStats.unique_values.add(strValue);
        }
      });
    }
  }

  if (totalRows === 0) {
    return {
      summary: {
        total_rows: 0,
        error_count: 0,
        columns_checked: [],
        message: 'No data found in the file'
      },
      column_issues: {}
    };
  }

  // Calculate statistics for each column
  const columnStats = columns.map(col => {
    const issues = columnIssues[col];
    const filledValues = totalRows - issues.null_values - issues.na_values - issues.empty_strings;
    
    // Calculate basic statistics for value lengths
    let lengthStats = null;
    if (issues.value_lengths.length > 0) {
      issues.value_lengths.sort((a: number, b: number) => a - b);
      const min = issues.value_lengths[0];
      const max = issues.value_lengths[issues.value_lengths.length - 1];
      const median = issues.value_lengths[Math.floor(issues.value_lengths.length / 2)];
      const avg = issues.value_lengths.reduce((a: number, b: number) => a + b, 0) / issues.value_lengths.length;
      
      lengthStats = { min, max, median, avg };
    }
    
    return {
      column_name: col,
      total_values: totalRows,
      missing_values: issues.null_values + issues.na_values + issues.empty_strings,
      completeness_percentage: ((filledValues / totalRows) * 100).toFixed(2) + '%',
      unique_values: issues.unique_values.size,
      uniqueness_percentage: ((issues.unique_values.size / totalRows) * 100).toFixed(2) + '%',
      potential_data_types: {
        email: issues.potential_emails,
        phone: issues.potential_phones,
        numeric: issues.numeric_values,
        date: issues.date_values
      },
      sample_values: Array.from(issues.sample_values).slice(0, 5),
      value_length_stats: lengthStats,
      data_quality_issues: {
        null_values: issues.null_values,
        na_values: issues.na_values,
        empty_strings: issues.empty_strings
      }
    };
  });

  return {
    summary: {
      total_rows: totalRows,
      error_count: totalErrors,
      columns_checked: columns,
      data_quality_score: ((1 - (totalErrors / (totalRows * columns.length))) * 100).toFixed(2) + '%'
    },
    column_stats: columnStats
  };
};

// ... [rest of your existing checkDataQuality function remains the same] ...

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return new Response(JSON.stringify({ error: 'No file uploaded' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validate file type
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      return new Response(JSON.stringify({ error: 'Invalid file type. Please upload Excel or CSV file' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Read file
    const arrayBuffer = await file.arrayBuffer();
    let workbook;
    try {
      console.log('Reading Excel file...');
      
      workbook = XLSX.read(arrayBuffer, { type: 'array' });
    } catch (e) {
      console.log('Error reading Excel file:', e);
      
      return new Response(JSON.stringify({ error: 'Invalid Excel file format' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      console.log('No sheets found in the Excel file');
      
      return new Response(JSON.stringify({ error: 'No sheets found in the Excel file' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    if (!sheet) {
      console.log('Could not access the first sheet in the file');
      
      return new Response(JSON.stringify({ error: 'Could not access the first sheet in the file' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Process in chunks
    const chunks = processInChunks(sheet);
    if (chunks.length === 0) {
      console.log('No data found in the Excel sheet');
      
      return new Response(JSON.stringify({ error: 'No data found in the Excel sheet' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const qualityReport = checkDataQuality(chunks);

    return new Response(
      JSON.stringify({ 
        message: 'Success', 
        qualityReport,
        sample_data: chunks[0]?.slice(0, 10) || []
      }), 
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Upload error:', error);
    return new Response(JSON.stringify({ 
      error: 'Upload failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}