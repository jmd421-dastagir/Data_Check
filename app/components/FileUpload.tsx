"use client";

import { useState } from "react";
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
  LineChart,
  Line,
} from "recharts";

const COLORS = [
  "#0088FE",
  "#00C49F",
  "#FFBB28",
  "#FF8042",
  "#8884D8",
  "#82CA9D",
];

type ColumnStat = {
  column_name: string;
  total_values: number;
  missing_values: number;
  completeness_percentage: string;
  unique_values: number;
  uniqueness_percentage: string;
  potential_data_types: any;
  sample_values: any[];
  value_length_stats: any;
  data_quality_issues: any;
};

type QualityReport = {
  summary: {
    total_rows: number;
    error_count: number;
    columns_checked: string[];
    data_quality_score: string;
  };
  column_stats: ColumnStat[];
};

export default function DataQualityDashboard() {
  const [file, setFile] = useState<File | null>(null);
  const [qualityReport, setQualityReport] = useState<QualityReport | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async () => {
    if (!file) {
      setError("Please select a file first");
      return;
    }

    setIsLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/fileUpload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}`);
      }

      const result = await response.json();
      console.log("response ", result);

      if (!result) {
        throw new Error("No data received from server");
      }

      // Fixed: Set the quality report directly from result
      // The API seems to return the quality data directly, not nested under 'quality'
      setQualityReport(result.qualityReport);
      console.log(qualityReport);
    } catch (error) {
      console.error("Error uploading file:", error);
      setError(
        error instanceof Error ? error.message : "An unknown error occurred"
      );
      setQualityReport(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Prepare data for visualizations
  const prepareChartData = () => {
    if (
      !qualityReport ||
      !qualityReport.column_stats ||
      !Array.isArray(qualityReport.column_stats)
    ) {
      return {
        completenessData: [],
        uniquenessData: [],
        missingValuesData: [],
        issueDistributionData: [],
      };
    }

    try {
      // Prepare completeness data
      const completenessData = qualityReport.column_stats.map((column) => ({
        name: column.column_name || "Unknown",
        completeness: parseFloat(
          (column.completeness_percentage || "0%").replace("%", "")
        ),
        missing: column.missing_values || 0,
      }));

      // Prepare uniqueness data
      const uniquenessData = qualityReport.column_stats.map((column) => ({
        name: column.column_name || "Unknown",
        uniqueness: parseFloat(
          (column.uniqueness_percentage || "0%").replace("%", "")
        ),
      }));

      // Prepare missing values data
      const missingValuesData = qualityReport.column_stats
        .filter((column) => (column.missing_values || 0) > 0)
        .map((column) => ({
          name: column.column_name || "Unknown",
          value: column.missing_values || 0,
        }));

      // Prepare issue distribution data
      const issueDistributionData = [
        {
          name: "Missing Values",
          value: qualityReport.column_stats.reduce(
            (sum, col) => sum + (col.missing_values || 0),
            0
          ),
        },
        {
          name: "Duplicate Values",
          value: qualityReport.column_stats.reduce(
            (sum, col) =>
              sum + ((col.total_values || 0) - (col.unique_values || 0)),
            0
          ),
        },
        {
          name: "Data Type Issues",
          value: qualityReport.column_stats.reduce(
            (sum, col) =>
              sum + (col.data_quality_issues?.invalid_types?.length || 0),
            0
          ),
        },
        {
          name: "Format Issues",
          value: qualityReport.column_stats.reduce(
            (sum, col) =>
              sum + (col.data_quality_issues?.invalid_formats?.length || 0),
            0
          ),
        },
      ].filter((item) => item.value > 0);

      return {
        completenessData,
        uniquenessData,
        missingValuesData,
        issueDistributionData,
      };
    } catch (error) {
      console.error("Error preparing chart data:", error);
      return {
        completenessData: [],
        uniquenessData: [],
        missingValuesData: [],
        issueDistributionData: [],
      };
    }
  };

  const downloadReport = async () => {

  const reportContent = document.getElementById("excel-report");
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
    pdf.save('excel_data_qulaity_report.pdf');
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

  const {
    completenessData,
    uniquenessData,
    missingValuesData,
    issueDistributionData,
  } = prepareChartData();

  return (
    <div className="p-6 max-w-7xl mx-auto bg-gray-50 min-h-screen">
      <div className="mb-8 bg-white p-6 rounded-lg shadow">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
         Welcome to   Data Quality Dashboard 😊
        </h1>
        <p className="text-gray-600 mb-6">
          Upload your dataset to analyze data quality metrics
        </p>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-500 text-red-700">
            <p>{error}</p>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Dataset File
            </label>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-gray-500
                file:mr-4 file:py-2 file:px-4
                file:rounded-md file:border-0
                file:text-sm file:font-semibold
                file:bg-blue-50 file:text-blue-700
                hover:file:bg-blue-100"
            />
          </div>
          <button
            onClick={handleFileUpload}
            disabled={!file || isLoading}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-6 rounded-md
              disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <span className="flex items-center">
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Analyzing...
              </span>
            ) : (
              "Analyze Data"
            )}
          </button>
        </div>
      </div>
      <div id="excel-report" className="space-y-8">

      {qualityReport && (
        <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded" >
            <div className="bg-white flex justify-between text-black p-4 rounded-lg shadow mb-6">
              <h2 className="text-xl font-semibold">Excel Data  Report</h2>
              <button
                onClick={() => downloadReport()}
                className=" px-2 py-1 bg-green-600 text-white rounded-md font-medium hover:bg-green-700 "
              >
                Download Report
              </button>
            </div>
          <p className="text-sm text-yellow-800">
            Debug: Quality report loaded successfully. Rows:{" "}
            {qualityReport.summary?.total_rows}, Columns:{" "}
            {qualityReport.column_stats?.length}
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-sm text-yellow-700">
              View raw data structure
            </summary>
            <pre className="mt-2 text-xs bg-yellow-100 p-2 rounded overflow-auto max-h-32">
              {JSON.stringify(qualityReport, null, 2)}
            </pre>
          </details>
        </div>
      )}
      
      {qualityReport &&
        qualityReport.column_stats &&
        Array.isArray(qualityReport.column_stats) && (
          <div className="space-y-8">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Data Quality Score
                </h3>
                <div className="flex items-center">
                  <div className="text-4xl font-bold text-blue-600">
                    {qualityReport.summary?.data_quality_score || "N/A"}
                  </div>
                  <div className="ml-4">
                    <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600"
                        style={{
                          width:
                            qualityReport.summary?.data_quality_score || "0%",
                        }}
                      ></div>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      {qualityReport.summary?.error_count || 0} issues found
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Records Analyzed
                </h3>
                <div className="text-4xl font-bold text-green-600">
                  {qualityReport.summary?.total_rows || 0}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {qualityReport.summary?.columns_checked?.length || 0} columns
                  checked
                </p>
              </div>

              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Missing Values
                </h3>
                <div className="text-4xl font-bold text-amber-600">
                  {qualityReport.column_stats.reduce(
                    (sum, col) => sum + (col.missing_values || 0),
                    0
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Across{" "}
                  {
                    qualityReport.column_stats.filter(
                      (col) => (col.missing_values || 0) > 0
                    ).length
                  }{" "}
                  columns
                </p>
              </div>

              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Duplicate Values
                </h3>
                <div className="text-4xl font-bold text-red-600">
                  {qualityReport.column_stats.reduce(
                    (sum, col) =>
                      sum +
                      ((col.total_values || 0) - (col.unique_values || 0)),
                    0
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Across{" "}
                  {
                    qualityReport.column_stats.filter(
                      (col) =>
                        (col.unique_values || 0) < (col.total_values || 0)
                    ).length
                  }{" "}
                  columns
                </p>
              </div>
            </div>

            {/* Data Visualizations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Column Completeness
                </h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={completenessData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip
                        formatter={(value) => [`${value}%`, "Completeness"]}
                      />
                      <Legend />
                      <Bar
                        dataKey="completeness"
                        fill="#8884d8"
                        name="Completeness"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Column Uniqueness
                </h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={uniquenessData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip
                        formatter={(value) => [`${value}%`, "Uniqueness"]}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="uniqueness"
                        stroke="#82ca9d"
                        name="Uniqueness"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Missing Values by Column
                </h3>
                <div className="h-80">
                  {missingValuesData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={missingValuesData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar
                          dataKey="value"
                          fill="#FF8042"
                          name="Missing Values"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-500">
                      No missing values found in the dataset
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Issue Type Distribution
                </h3>
                <div className="h-80">
                  {issueDistributionData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={issueDistributionData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                          nameKey="name"
                          label={({ name, percent }) =>
                            `${name}: ${(percent * 100).toFixed(0)}%`
                          }
                        >
                          {issueDistributionData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={COLORS[index % COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => [value, "Count"]} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-500">
                      No data quality issues found
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Detailed Column Statistics */}

            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Column Statistics
              </h3>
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
                        Missing Values
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Null Values
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        NA Values
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Empty Strings
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Uniqueness
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Data Types
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {qualityReport.column_stats.map((column, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {column.column_name || "Unknown"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <div className="flex items-center">
                            <span className="mr-2">
                              {column.completeness_percentage || "0%"}
                            </span>
                            <div className="w-full bg-gray-200 rounded-full h-2.5">
                              <div
                                className="bg-blue-600 h-2.5 rounded-full"
                                style={{
                                  width: column.completeness_percentage || "0%",
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {column.missing_values || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {column.data_quality_issues?.null_values || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {column.data_quality_issues?.na_values || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {column.data_quality_issues?.empty_strings || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <div className="flex items-center">
                            <span className="mr-2">
                              {column.uniqueness_percentage || "0%"}
                            </span>
                            <div className="w-full bg-gray-200 rounded-full h-2.5">
                              <div
                                className="bg-green-600 h-2.5 rounded-full"
                                style={{
                                  width: column.uniqueness_percentage || "0%",
                                }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {Object.keys(column.potential_data_types || {}).join(
                            ", "
                          ) || "Unknown"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Data Quality Issues */}
            {/* <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Detailed Data Quality Issues</h3>
            <div className="space-y-6">
              {qualityReport.column_stats.map((column) => {
                if (!column.data_quality_issues && (column.missing_values || 0) === 0 && (column.total_values || 0) === (column.unique_values || 0)) return null;

                return (
                  <div key={column.column_name || Math.random()} className="border rounded-lg p-4">
                    <h4 className="font-medium text-gray-800 mb-2">
                      {column.column_name || 'Unknown Column'} Issues
                    </h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                   
                      {(column.missing_values || 0) > 0 && (
                        <div className="bg-red-50 p-3 rounded">
                          <div className="flex justify-between">
                            <span className="font-medium text-red-700">Missing Values</span>
                            <span className="text-red-700">{column.missing_values || 0}</span>
                          </div>
                          <div className="text-sm text-red-600 mt-1">
                            {column.completeness_percentage || '0%'} complete
                          </div>
                        </div>
                      )}

              
                      {(column.total_values || 0) > (column.unique_values || 0) && (
                        <div className="bg-amber-50 p-3 rounded">
                          <div className="flex justify-between">
                            <span className="font-medium text-amber-700">Duplicate Values</span>
                            <span className="text-amber-700">{(column.total_values || 0) - (column.unique_values || 0)}</span>
                          </div>
                          <div className="text-sm text-amber-600 mt-1">
                            {column.uniqueness_percentage || '0%'} unique
                          </div>
                        </div>
                      )}

                     
                      {column.data_quality_issues?.invalid_types?.length > 0 && (
                        <div className="bg-purple-50 p-3 rounded">
                          <div className="flex justify-between">
                            <span className="font-medium text-purple-700">Type Mismatches</span>
                            <span className="text-purple-700">{column.data_quality_issues.invalid_types.length}</span>
                          </div>
                          <div className="text-sm text-purple-600 mt-1">
                            Expected: {Object.keys(column.potential_data_types || {}).join(', ') || 'Unknown'}
                          </div>
                        </div>
                      )}

                  
                      {column.data_quality_issues?.invalid_formats?.length > 0 && (
                        <div className="bg-blue-50 p-3 rounded">
                          <div className="flex justify-between">
                            <span className="font-medium text-blue-700">Format Issues</span>
                            <span className="text-blue-700">{column.data_quality_issues.invalid_formats.length}</span>
                          </div>
                          <div className="text-sm text-blue-600 mt-1">
                            Invalid formats detected
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div> */}
          </div>
        )}
      </div>
    </div>
  );
}
