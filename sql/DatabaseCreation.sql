 -- DROP TABLE IF EXISTS PatientSchedule;
 -- DROP TABLE IF EXISTS PatientMedication;
 -- DROP TABLE IF EXISTS PatientTest;
 -- DROP TABLE IF EXISTS `Break`;
 -- DROP TABLE IF EXISTS TimeClock;
 -- DROP TABLE IF EXISTS Persons;
 -- DROP TABLE IF EXISTS EventList;
 -- DROP TABLE IF EXISTS Roles;




Create Table IF NOT EXISTS Roles (
    RoleCode VarChar(10) Not Null, -- Role Code
    RoleName VarChar(255) Not Null, -- Role Name
    RoleDescription VarChar(255) Null, -- Role Description
    
    Constraint pk_RoleCode
    PRIMARY KEY (RoleCode)
);



CREATE TABLE IF NOT EXISTS Persons (
    PersonID int unsigned Not Null AUTO_INCREMENT, -- Primary Key
    Name varchar(255) Not Null, -- Person's First and Last Name
    Email varchar(255) Null, -- Person's Email Address
    Password varchar(255) Not Null, -- Person's Password (Hashed and Salted)
    RoleCode varchar(10) Not Null, -- Role

    Constraint pk_PersonID 
    PRIMARY KEY (PersonID),

    Constraint fk_RoleCode 
    FOREIGN KEY (RoleCode) REFERENCES Roles(RoleCode)
    ON DELETE Restrict
    ON UPDATE CASCADE
);

CREATE Table IF NOT EXISTS TimeClock (
    ShiftID INT Unsigned Not Null AUTO_INCREMENT, -- Primary Key
    PersonID INT Unsigned Not Null, -- Foreign Key to Persons Table
    ClockIn DATETIME Not Null, -- Clock In Time
    ClockOut DATETIME Null, -- Clock Out Time can be null if not clocked out

    Constraint pk_ShiftID
    PRIMARY KEY (ShiftID),

    Constraint fk_PersonID
    Foreign KEY (PersonID) REFERENCES Persons(PersonID)
    ON DELETE Restrict
    ON UPDATE CASCADE
);

Create Table IF NOT EXISTS Break (
    BreakID INT Unsigned Not Null AUTO_INCREMENT, -- Primary Key
    ShiftID INT Unsigned Not Null, -- Foreign Key to TimeClock Table
    NurseID INT Unsigned Not Null, -- Foreign Key to Persons Table
    BreakStart DATETIME Not Null, -- Break Start Time
    BreakEnd DATETIME Null, -- Break End Time can be null if not clocked out

    Constraint pk_BreakID
    PRIMARY KEY (BreakID, ShiftID, NurseID), -- Composite Primary Key

    Constraint fk_ShiftID
    Foreign KEY (ShiftID) REFERENCES TimeClock(ShiftID)
    ON Delete CASCADE
    On UPDATE CASCADE,

    Constraint fk_NurseID
    Foreign KEY (NurseID) REFERENCES Persons(PersonID)
    ON Delete CASCADE
    On UPDATE CASCADE
);

Create Table If Not Exists PatientTest (
    
    TestID INT Unsigned Not Null AUTO_INCREMENT, -- Primary Key
    PatientID INT Unsigned Not Null, -- Foreign Key to Persons Table
    NurseID INT Unsigned Not Null, -- Foreign Key to Persons Table
    BloodSugarLevel DECIMAL(6,2) Not Null, -- Blood Sugar Level
    Weight DECIMAL(6,2) Not Null, -- Weight
    TestDate DATETIME Not Null, -- Test Date

    Constraint pk_TestID
    PRIMARY KEY (TestID),

    Constraint fk_PatientID
    FOREIGN KEY (PatientID)
    REFERENCES Persons(PersonID)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

    Constraint fk_NurseID
    FOREIGN KEY (NurseID) REFERENCES Persons(PersonID)
    ON DELETE Restrict
    ON UPDATE CASCADE
);

Create Table If Not Exists PatientMedication (
    MedicationID INT Unsigned Not Null AUTO_INCREMENT, -- Primary Key
    PatientID INT Unsigned Not Null, -- Foreign Key to Persons Table
    NurseID INT Unsigned Not Null, -- Foreign Key to Persons Table
    MedicationName VarChar(255) Not Null, -- Medication Name
    AmountGiven VarChar(50) Not Null, -- Amount and unit given
    AdministrationTime DATETIME Not Null, -- Administration Time

    Constraint pk_MedicationID
    PRIMARY KEY (MedicationID, PatientID), -- Composite Primary Key

    Constraint fk_PatientID
    FOREIGN KEY (PatientID)
    REFERENCES Persons(PersonID)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

    Constraint fk_NurseID
    FOREIGN KEY (NurseID) REFERENCES Persons(PersonID)
    ON DELETE Restrict
    ON UPDATE CASCADE
);

Create Table If Not Exists EventList(
    EventCode VarChar(10) Not Null, -- Event Code
    EventName VarChar(255) Not Null, -- Event Name
    EventDescription VarChar(255) Null, -- Event Description

    Constraint pk_EventCode
    PRIMARY KEY (EventCode)
);

Create Table IF NOT EXISTS PatientSchedule(
    EventID INT Unsigned Not Null AUTO_INCREMENT, -- Primary Key
    PatientID INT Unsigned Not Null, -- Foreign Key to Persons Table
    EventCode VarChar(10) Not Null, -- Event Code
    TimeRequired DATETIME Not Null, -- Time Required
    DaysRepeated VarChar(255) Not Null, -- Days Repeated such as "Monday, Wednesday, Friday"

    Constraint pk_EventID
    PRIMARY KEY (EventID, PatientID), -- Composite Primary Key

    Constraint fk_PatientID
    FOREIGN KEY (PatientID) REFERENCES Persons(PersonID)
    ON DELETE CASCADE -- This will delete all related schedules if a patient is deleted
    ON UPDATE CASCADE,

    Constraint fk_EventCode
    FOREIGN KEY (EventCode) REFERENCES EventList(EventCode)
    ON DELETE Restrict
    ON UPDATE CASCADE
);

