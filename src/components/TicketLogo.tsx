/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

interface TicketLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  withSymbol?: boolean;
}

export const TicketSymbol: React.FC<{
  size?: "sm" | "md" | "lg";
  className?: string;
}> = ({ size = "md", className = "" }) => {
  const dimensions = { sm: "w-5 h-5", md: "w-7 h-7", lg: "w-9 h-9" }[size];

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      className={`text-[#762F40] ${dimensions} ${className}`}
      aria-hidden="true"
    >
      <path d="M16 27V14M16 21C6 21 5 14 7 8c7 0 10 6 9 13ZM16 16C16 7 22 4 27 5c0 7-4 11-11 11Z" />
    </svg>
  );
};

export const TicketLogo: React.FC<TicketLogoProps> = ({
  className = "",
  size = "md",
  withSymbol = true,
}) => {
  const textClasses = {
    sm: "text-2xl",
    md: "text-3xl",
    lg: "text-4xl",
  }[size];

  return (
    <div
      className={`inline-flex items-center gap-2.5 font-sans font-bold text-[#302722] ${className}`}
    >
      {withSymbol && <TicketSymbol size={size} />}
      <span className="flex flex-col items-center select-none">
        <span
          className={`font-serif font-medium leading-[0.85] tracking-tight ${textClasses}`}
        >
          cozi
        </span>
        <span className="text-[8px] font-sans tracking-[0.35em] font-medium mt-1.5 ml-0.5">
          HOME
        </span>
      </span>
    </div>
  );
};
