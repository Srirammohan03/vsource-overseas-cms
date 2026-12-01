import React, { useRef, useState } from "react";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import axios from "axios";
import { toast } from "sonner";

const WantTOStudyForm: React.FC = () => {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedOption, setSelectedOption] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);

  const submissionKeyRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  const options = ["Masters in abroad", "Education Loan Guidance"];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loading || submittingRef.current) return;

    const studentName = name.trim();

    let mobile = phone.replace(/\D/g, "");

    if (mobile.length === 12 && mobile.startsWith("91")) {
      mobile = mobile.slice(2);
    }

    if (!studentName) {
      toast.error("Please enter your name");
      return;
    }

    if (!/^\d{10}$/.test(mobile)) {
      toast.error("Please enter a valid 10-digit phone number");
      return;
    }

    if (!selectedOption) {
      toast.error("Please select a service");
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const submissionKey =
        submissionKeyRef.current ||
        (submissionKeyRef.current = window.crypto.randomUUID());

      const payload = {
        studentName,
        phone: mobile,
        serviceRequired: selectedOption,
        submissionKey,
      };

      const { status, data } = await axios.post<{
        success: boolean;
        enquiryNumber?: number;
        error?: string;
      }>("/api/public/enquiries", payload);

      if ((status === 200 || status === 201) && data?.success === true) {
        toast.success("Submitted successfully!");

        setName("");
        setPhone("");
        setSelectedOption("");
        setShowDropdown(false);

        submissionKeyRef.current = null;
      } else {
        toast.error(
          "We could not confirm your enquiry was saved. Please try again.",
        );
      }
    } catch (error) {
      console.error("Submission error:", error);

      const message = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error ||
          "Network error. Your enquiry was not confirmed; please try again."
        : "We could not save your enquiry right now. Please try again.";

      toast.error(message);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleOptionClick = (option: string) => {
    if (loading) return;

    if (selectedOption !== option) {
      submissionKeyRef.current = null;
    }

    setSelectedOption(option);
    setShowDropdown(false);
  };

  return (
    <form onSubmit={handleSubmit} className="p-7 space-y-4">
      <div className="space-y-1">
        <Label>
          Name <span className="text-red-500">*</span>
        </Label>

        <Input
          type="text"
          placeholder="Enter your full name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            submissionKeyRef.current = null;
          }}
          disabled={loading}
          required
        />
      </div>

      <div className="space-y-1">
        <Label>
          Mobile <span className="text-red-500">*</span>
        </Label>

        <PhoneInput
          country={"in"}
          value={phone}
          onChange={(value) => {
            setPhone(value);
            submissionKeyRef.current = null;
          }}
          countryCodeEditable={false}
          disableCountryCode={false}
          disabled={loading}
          inputProps={{
            required: true,
            name: "phone",
            className:
              "w-full rounded-md py-2 px-3 pl-12 focus:ring-2 focus:ring-blue-400 outline-none border",
          }}
        />
      </div>

      <div className="space-y-1 relative">
        <Label>
          Service Required <span className="text-red-500">*</span>
        </Label>

        <div
          className="border border-gray-300 rounded-md px-4 py-3 text-gray-700 flex justify-between items-center cursor-pointer"
          onClick={() => {
            if (!loading) {
              setShowDropdown(!showDropdown);
            }
          }}
        >
          <span>{selectedOption || "Select Service"}</span>

          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 text-gray-500"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </div>

        {showDropdown && (
          <div className="absolute w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
            {options.map((option, index) => (
              <div
                key={index}
                className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-gray-800"
                onClick={() => handleOptionClick(option)}
              >
                {option}
              </div>
            ))}
          </div>
        )}
      </div>

      <Button
        type="submit"
        className="w-full py-2 rounded-lg font-semibold text-white shadow-md bg-gradient-to-r from-orange-400 to-red-500 hover:opacity-90"
        disabled={loading}
      >
        {loading ? "Submitting..." : "Submit"}
      </Button>
    </form>
  );
};

export default WantTOStudyForm;
