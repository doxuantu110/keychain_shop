"use client";
import { DashboardProductTable, DashboardSidebar } from "@/components";
import React from "react";

const DashboardProducts = () => {
  return (
    <div className="bg-[#FAF9F6] min-h-screen flex flex-col xl:flex-row">
      <DashboardSidebar />
      <main className="flex-1 p-6 sm:p-10">
        <DashboardProductTable />
      </main>
    </div>
  );
};

export default DashboardProducts;
