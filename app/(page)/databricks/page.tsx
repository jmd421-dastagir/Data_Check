"use client";

// import html2canvas from "html2canvas";
import html2canvas from "html2canvas-pro";
import jsPDF from "jspdf";
import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";

const COLORS = [
  "#FF3621",
  "#00C4A2",
  "#FFBB28",
  "#8884D8",
  "#82CA9D",
  "#FF8042",
];

interface ApiResponse {
  table: {
    columns: string[];
    rows: any[][];
  };
  qualityReport: {
    summary: {
      total_rows: number;
      error_count: number;
      columns_checked: string[];
      data_quality_score: string;
    };
    column_stats: {
      column_name: string;
      total_values: number;
      missing_values: number;
      completeness_percentage: string;
      unique_values: number;
      uniqueness_percentage: string;
      potential_data_types: Record<string, any>;
      sample_values: any[];
      data_quality_issues: Record<string, any>;
    }[];
  };
}

export default function DatabricksDashboard() {
  const [apiData, setApiData] = useState<ApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "quality">("table");

  // Fetch all data once when component mounts
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/databricks");
        if (!response.ok) throw new Error(`Server error: ${response.status}`);

        const data = await response.json();
        setApiData(data);
        console.log("Fetched data:", data);
      } catch (error) {
        console.error("Fetch error:", error);
        setError(error instanceof Error ? error.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  // Prepare chart data from quality report
  const prepareChartData = () => {
    if (!apiData?.qualityReport) return null;

    // Completeness data
    const completenessData = apiData.qualityReport.column_stats.map(
      (column) => ({
        name: column.column_name,
        completeness: parseFloat(
          column.completeness_percentage.replace("%", "")
        ),
        missing: column.missing_values,
      })
    );

    // Issue distribution
    const issueDistributionData = [
      {
        name: "Missing Values",
        value: apiData.qualityReport.column_stats.reduce(
          (sum, col) => sum + col.missing_values,
          0
        ),
      },
      {
        name: "Negative Numbers",
        value: apiData.qualityReport.column_stats.reduce(
          (sum, col) => sum + (col.data_quality_issues.negative_numbers || 0),
          0
        ),
      },
      {
        name: "Null Values",
        value: apiData.qualityReport.column_stats.reduce(
          (sum, col) => sum + (col.data_quality_issues.null_values || 0),
          0
        ),
      },
    ].filter((item) => item.value > 0);

    return { completenessData, issueDistributionData };
  };

  const chartData = prepareChartData();

//   const downloadReport = () => {
//     if (!apiData) return;
//     const reportContent = document.getElementById("quality-report");
//     if (!reportContent) return;

//     console.log("Downloading report...");

//     const htmlContent = `
//     <html>
//       <head>
//         <title>Databricks Quality Report</title>
//         <style>
//           body {
//             font-family: Arial, sans-serif;
//             padding: 20px;
//             background-color: #f9f9f9;
//             color: #333;
//           }
//           h1, h2 {
//             color: #007bff;
//           }
//           table {
//             width: 100%;
//             border-collapse: collapse;
//             margin-top: 20px;
//           }
//           th, td {
//             border: 1px solid #ccc;
//             padding: 8px 12px;
//             text-align: left;
//           }
//           th {
//             background-color: #007bff;
//             color: white;
//           }
//           tr:nth-child(even) {
//             background-color: #f2f2f2;
//           }
//           .section {
//             margin-bottom: 30px;
//           }
//         </style>
//       </head>
//       <body>
//         ${reportContent.innerHTML}
//       </body>
//     </html>
//   `;

//     const blob = new Blob([htmlContent], { type: "text/html" });
//     const url = URL.createObjectURL(blob);
//     const link = document.createElement("a");
//     link.href = url;
//     link.download = "databricks_quality_report.html";
//     document.body.appendChild(link);
//     link.click();
//     document.body.removeChild(link);
//     URL.revokeObjectURL(url);
//   };
// ...existing code...
const downloadReport = async () => {
  if (!apiData) return;
  const reportContent = document.getElementById("quality-report");
  if (!reportContent) return;

  console.log("Downloading report as PDF...");

  try {
    // Dynamically import html2canvas-pro and jsPDF
    const html2canvas = (await import('html2canvas-pro')).default;
    const { jsPDF } = await import('jspdf');

    // Create a clone of the report content
    const clone = reportContent.cloneNode(true) as HTMLElement;
    clone.style.width = `${reportContent.offsetWidth}px`;
    clone.style.overflow = 'visible';
    clone.style.padding = '40px'; // Increased padding for better margins
    clone.style.backgroundColor = '#ffffff';
    
    // Append clone to body but keep it invisible
    clone.style.position = 'absolute';
    clone.style.left = '-9999px';
    document.body.appendChild(clone);

    // Hide interactive elements
    const elementsToHide = clone.querySelectorAll('button, input, select, textarea');
    elementsToHide.forEach(el => (el as HTMLElement).style.display = 'none');

    // Convert charts to images with higher quality
    await convertChartsToImages(clone, html2canvas);

    // Generate PDF with better settings
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
      putOnlyUsedFonts: true,
      hotfixes: ["px_scaling"],
      floatPrecision: 'smart'
    });

    // Use html2canvas-pro with enhanced configuration
    const canvas = await html2canvas(clone, {
      scale: 3,
      logging: true,
      useCORS: true,
      allowTaint: true,
      scrollX: 0,
      scrollY: 0,
      backgroundColor: '#ffffff',
      ignoreElements: (element) => {
        // Ignore any hidden elements
        return (element as HTMLElement).style.display === 'none';
      },
      onclone: (clonedDoc) => {
        // Optionally, ensure fonts are loaded here if needed
      }
    });


    const imgData = canvas.toDataURL('image/png', 1.0);
    const imgWidth = pdf.internal.pageSize.getWidth() - 40; // Add margins
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    // Add content to PDF with proper margins
    pdf.addImage(imgData, 'PNG', 20, 20, imgWidth, imgHeight, undefined, 'FAST');

    // Handle multi-page content
    let heightLeft = imgHeight;
    let position = 0;
    const pageHeight = pdf.internal.pageSize.getHeight() - 40;

    while (heightLeft >= 0) {
      position = heightLeft - pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 20, -position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pageHeight;
    }

    // Save and clean up
    pdf.save('databricks_quality_report.pdf');
    document.body.removeChild(clone);
  } catch (error) {
    console.error('Error generating PDF:', error);
    // Optionally show user feedback
  }
};

// Enhanced chart conversion with html2canvas-pro
const convertChartsToImages = async (parentElement: HTMLElement, html2canvas: any) => {
  const charts = parentElement.querySelectorAll('.recharts-wrapper, .chart-container');
  
  for (const chart of charts) {
    try {
      const chartElement = chart as HTMLElement;
      
      // Preserve original styles
      const originalStyles = {
        background: chartElement.style.background,
        position: chartElement.style.position,
        zIndex: chartElement.style.zIndex
      };

      // Prepare for capture
      chartElement.style.background = '#ffffff';
      chartElement.style.position = 'relative';
      chartElement.style.zIndex = '0';

      // Capture with higher quality settings
      const canvas = await html2canvas(chartElement, {
        scale: 3,
        logging: false,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        windowWidth: chartElement.scrollWidth,
        windowHeight: chartElement.scrollHeight
      });

      // Create replacement image
      const img = new Image();
      img.src = canvas.toDataURL('image/png', 1.0);
      img.style.width = '100%';
      img.style.height = 'auto';
      img.style.display = 'block';
      img.style.margin = '0 auto';

      // Replace chart with image
      const container = chartElement.parentElement;
      if (container) {
        container.style.overflow = 'visible';
        container.replaceChild(img, chartElement);
      }

      // Restore original styles if needed
      Object.assign(chartElement.style, originalStyles);
    } catch (err) {
      console.warn('Failed to convert chart to image:', err);
    }
  }
};

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-600 to-red-800 text-white p-6 rounded-lg shadow mb-6">
        <div className="flex items-center">
          <div className="bg-white p-2 rounded-lg mr-4">
            <svg
              className="w-8 h-8 text-red-600"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2L2 7v10l10 5 10-5V7L12 2zm0 2.5L20 9v6l-8 4-8-4V9l8-4.5zM12 15l-5-3v-2l5 3 5-3v2l-5 3z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold">
              Databricks Data Quality Dashboard
            </h1>
            <p className="text-red-100">Analyzing table: employee</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 mb-6">
        <button
          onClick={() => setViewMode("table")}
          disabled={isLoading}
          className={`px-4 py-2 rounded-md font-medium ${
            isLoading
              ? "bg-gray-400"
              : viewMode === "table"
              ? "bg-blue-600 text-white"
              : "bg-gray-800 hover:bg-gray-300 hover:text-gray-900"
          }`}
        >
          View Table Data
        </button>

        <button
          onClick={() => setViewMode("quality")}
          disabled={isLoading}
          className={`px-4 py-2 rounded-md font-medium ${
            isLoading
              ? "bg-gray-400"
              : viewMode === "quality"
              ? "bg-red-600 text-gray-300"
              : "bg-gray-200 hover:bg-gray-300 hover:text-gray-900 text-black"
          }`}
        >
          View Quality Report
        </button>

      
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 mb-6">
          <p>{error}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex justify-center items-center p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
        </div>
      )}

      {/* Main Content */}
      {!isLoading && viewMode === "table" && apiData?.table && (
        <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
          <div className="p-4 border-b">
            <h2 className="text-xl font-semibold">Table Preview</h2>
            <p className="text-sm text-gray-500">
              Showing {apiData.table.rows.length} rows with{" "}
              {apiData.table.columns.length} columns
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {apiData.table.columns.map((col) => (
                    <th
                      key={col}
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {apiData.table.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td
                        key={j}
                        className="px-6 py-4 whitespace-nowrap text-sm text-gray-500"
                      >
                        {cell === null ? (
                          <span className="text-red-500">NULL</span>
                        ) : cell === "" ? (
                          <span className="text-yellow-500">EMPTY</span>
                        ) : (
                          cell.toString()
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isLoading &&
        viewMode === "quality" &&
        apiData?.qualityReport &&
        chartData && (
          <div className="space-y-6" id="quality-report">
            <div className="bg-white flex justify-between text-black p-4 rounded-lg shadow mb-6">
              <h2 className="text-xl font-semibold">Data Quality Report</h2>
              <button
                onClick={() => downloadReport()}
                className=" px-2 py-1 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 "
              >
                Download Report
              </button>
            </div>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
                <h3 className="text-sm font-medium text-gray-500">
                  Data Quality Score
                </h3>
                <p className="text-3xl font-bold text-gray-500">
                  {apiData.qualityReport.summary.data_quality_score}
                </p>
                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full"
                    style={{
                      width: `${parseFloat(
                        apiData.qualityReport.summary.data_quality_score.replace(
                          "%",
                          ""
                        )
                      )}%`,
                    }}
                  ></div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
                <h3 className="text-sm font-medium text-gray-500">
                  Total Records
                </h3>
                <p className="text-3xl font-bold text-gray-500">
                  {apiData.qualityReport.summary.total_rows}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {apiData.qualityReport.summary.columns_checked.length} columns
                  analyzed
                </p>
              </div>

              <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
                <h3 className="text-sm font-medium text-gray-500">
                  Total Issues
                </h3>
                <p className="text-3xl font-bold text-gray-500">
                  {apiData.qualityReport.summary.error_count}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {
                    apiData.qualityReport.column_stats.filter(
                      (c) => c.missing_values > 0
                    ).length
                  }{" "}
                  columns with issues
                </p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-4 rounded-lg shadow">
                <h3 className="text-lg font-medium mb-4">
                  Column Completeness
                </h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData.completenessData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip
                        formatter={(value) => [`${value}%`, "Completeness"]}
                        labelFormatter={(label) => `Column: ${label}`}
                      />
                      <Bar
                        dataKey="completeness"
                        fill="#00C4A2"
                        name="Completeness %"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg shadow">
                <h3 className="text-lg font-medium mb-4">Issue Distribution</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData.issueDistributionData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                        label={({ name, percent }) =>
                          `${name}: ${(percent * 100).toFixed(0)}%`
                        }
                      >
                        {chartData.issueDistributionData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value}`, "Count"]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Detailed Column Stats */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <div className="p-4 border-b">
                <h2 className="text-xl font-semibold">Column Statistics</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Column
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Completeness
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Uniqueness
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Missing Values
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Data Types
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 text-black">
                    {apiData.qualityReport.column_stats.map((col) => (
                      <tr key={col.column_name}>
                        <td className="px-6 py-4 whitespace-nowrap font-medium">
                          {col.column_name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="w-12">
                              {col.completeness_percentage}
                            </span>
                            <div className="w-full bg-gray-200 rounded-full h-2 ml-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full"
                                style={{
                                  width: `${parseFloat(
                                    col.completeness_percentage.replace("%", "")
                                  )}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="w-12">
                              {col.uniqueness_percentage}
                            </span>
                            <div className="w-full bg-gray-200 rounded-full h-2 ml-2">
                              <div
                                className="bg-green-600 h-2 rounded-full"
                                style={{
                                  width: `${parseFloat(
                                    col.uniqueness_percentage.replace("%", "")
                                  )}%`,
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {col.missing_values > 0 ? (
                            <span className="text-red-600 font-medium">
                              {col.missing_values}
                            </span>
                          ) : (
                            <span className="text-green-600">0</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {Object.keys(col.potential_data_types).join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
